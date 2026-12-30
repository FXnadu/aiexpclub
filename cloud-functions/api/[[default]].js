/**
 * 投稿 API（EdgeOne Pages / Makers 的 Node Functions catch-all）。
 *
 * 设计要点：
 * - 邮件只做通知，不做传输；文件走 HTTP，大文件走 Blob 预签名直传
 * - 身份用签名令牌（激活链接 / 登录链接 / 长期 member_key），不看发件人地址
 * - 元数据校验与构建期共用 `src/shared/content/meta.ts` 一份规则
 * - 发布 = 调 GitHub API 提交一次 commit，让 Actions 跑门禁后部署
 *
 * 路由一览见 docs/submission-pipeline.md。
 */
import { createHash } from 'node:crypto';

import {
  charLength,
  monthlyFileName,
  validateMonthlyDocument,
  validateMonthlyMeta,
} from '../../src/shared/content/meta.ts';
import {
  createUploadUrl,
  getText,
  listKeys,
  listStores,
  pendingKey,
  putText,
  remove,
} from '../_lib/blob.js';
import {
  abandonSubmissions,
  activateMember,
  adminLoginClear,
  adminLoginCount,
  adminLoginFailed,
  adminLoginUserCount,
  claimOutbox,
  DB_SECRET_KEY_KEY,
  DB_URL_KEY,
  findActiveMemberByKeyHash,
  findAdminByUsername,
  findDuplicateSha,
  findMemberByEmail,
  findMemberById,
  findMemberEmailById,
  findPublishedByIssue,
  findStaleSubmissions,
  findSubmissionForReview,
  findSubmissionOwnedBy,
  getSubmissionForPreview,
  getSubmissionById,
  getSubmissionQuota,
  insertMember,
  insertSubmission,
  listOutbox,
  listSubmissions,
  markOutboxSentByAdmin,
  markPublished,
  outboxFailed,
  outboxSent,
  rejectSubmission,
  touchAdminLogin,
  updateMemberName,
  updateSubmissionAfterCheck,
} from '../_lib/db.js';
import { env, isLocalBlob, optional, primeEnv, siteUrl } from '../_lib/env.js';
import { commitFile } from '../_lib/github.js';
import {
  bearer,
  buildCookie,
  clearCookie,
  html,
  json,
  problem,
  readForm,
  readJson,
  readCookie,
  redirect,
  SANDBOX_HEADERS,
} from '../_lib/http.js';
import {
  activationMail,
  enqueue,
  loginMail,
  publishedMail,
  receiptFailMail,
  receiptOkMail,
  rejectedMail,
} from '../_lib/mail.js';
import { verifyPassword } from '../_lib/password.js';
import {
  PURPOSES,
  hashMemberKey,
  randomId,
  randomMemberKey,
  safeEqual,
  sign,
  verify,
} from '../_lib/token.js';

const SESSION_MAX_AGE = 7 * 24 * 3600;
const ACTIVATE_TTL = 30 * 24 * 3600;
const LOGIN_TTL = 10 * 60;
const PREVIEW_TTL = 7 * 24 * 3600;
const UPLOAD_TTL = 15 * 60;
/** 列表里给的预览地址只活一小时：够看完，不给长期可转发的链接 */
const LIST_PREVIEW_TTL = 3600;

/** 上线自查用：这几个没配，接口会一个个报错，`/api/health` 直接把缺的名字列出来 */
const REQUIRED_ENV = [
  DB_URL_KEY,
  DB_SECRET_KEY_KEY,
  'TOKEN_SECRET',
  'INTERNAL_TOKEN',
  'ADMIN_TOKEN',
  'GITHUB_REPO',
  'GITHUB_TOKEN',
];

/** 每人每天最多提交几份、同时最多几份待审 */
const DAILY_QUOTA = 5;
const PENDING_QUOTA = 3;

/** 管理员账号登录：会话 7 天；10 分钟内失败 5 次锁定 */
const ADMIN_SESSION_MAX_AGE = 7 * 24 * 3600;
const ADMIN_MAX_ATTEMPTS = 5;
const ADMIN_COOKIE = 'aec_admin';
const ADMIN_PURPOSE = 'admin';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizeEmail = (value) =>
  String(value ?? '')
    .trim()
    .toLowerCase();
const sha256 = (value) => createHash('sha256').update(value).digest('hex');
const today = () => new Date().toISOString().slice(0, 10);

async function resolveActor(request) {
  const presented = bearer(request);

  // 管理员有两种进门方式：账号登录种下的会话 cookie，或备用的一次性 Bearer ADMIN_TOKEN
  const adminSession = verify(readCookie(request, ADMIN_COOKIE), ADMIN_PURPOSE);
  if (adminSession?.u) {
    const admin = await findAdminByUsername(adminSession.u);
    if (admin?.status === 'active') return { role: 'admin', admin };
  }

  const adminToken = optional('ADMIN_TOKEN');
  if (adminToken && presented && safeEqual(presented, adminToken)) {
    return { role: 'admin' };
  }

  if (presented && presented.startsWith('mk_')) {
    const member = await findActiveMemberByKeyHash(hashMemberKey(presented));
    if (member) return { role: 'member', member };
  }

  const session = verify(readCookie(request, 'aec_session'), PURPOSES.session);
  if (session?.m) {
    const member = await findMemberById(session.m);
    if (member?.status === 'active') return { role: 'member', member };
  }

  return null;
}

function requireInternal(request) {
  const token = request.headers.get('x-internal-token') ?? bearer(request);
  return Boolean(optional('INTERNAL_TOKEN')) && safeEqual(token, env('INTERNAL_TOKEN'));
}

// ─── 健康检查 ───────────────────────────────────────────────
async function handleHealth() {
  // 回显「哪几个必填变量还没配」，只报名字不报值，方便上线当天自查
  const missing = REQUIRED_ENV.filter((name) => !optional(name));
  return json({
    ok: true,
    local: isLocalBlob(),
    missing,
    time: new Date().toISOString(),
  });
}

// ─── 成员：申请、激活 ───────────────────────────────────────
async function handleCreateMember(request) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  const name = String(body?.name ?? '').trim();

  if (!EMAIL_PATTERN.test(email)) return problem(400, '邮箱格式不对');
  if (!name) return problem(400, '请填一个昵称');
  if (charLength(name) > 24) return problem(400, '昵称最多 24 个字');

  const existing = await findMemberByEmail(email);
  if (existing?.status === 'active') {
    return json({ ok: true, message: '这个邮箱已经是成员，直接去登录即可' });
  }

  const memberId = existing?.id ?? randomId('m');
  if (existing) {
    await updateMemberName(memberId, name);
  } else {
    await insertMember({ id: memberId, email, name });
  }

  // 每天最多补发一封激活信，既防刷屏，也允许「没收到就再点一次」
  const url = `${siteUrl()}/api/members/verify?t=${sign(
    { m: memberId, p: PURPOSES.activate },
    ACTIVATE_TTL,
  )}`;
  await enqueue(null, {
    dedupeKey: `activation:${memberId}:${today()}`,
    to: email,
    ...activationMail({ name, url }),
  });

  return json({ ok: true, message: '激活链接已发出，请查收邮件（也看一眼垃圾箱）' });
}

async function handleVerifyMember(request) {
  const token = new URL(request.url).searchParams.get('t');
  const payload = verify(token, PURPOSES.activate);
  if (!payload?.m) return html(page('链接无效', '这个激活链接无效或已过期。'), { status: 410 });

  const member = await findMemberById(payload.m);
  if (!member) return html(page('链接无效', '找不到对应的成员记录。'), { status: 404 });

  if (member.status === 'active') {
    return html(page('已经激活过了', `${member.name}，这个邮箱已经确认过，直接登录即可。`));
  }

  const memberKey = randomMemberKey();
  await activateMember(member.id, hashMemberKey(memberKey));

  const sessionToken = sign({ m: member.id, p: PURPOSES.session }, SESSION_MAX_AGE);
  return html(
    page(
      '邮箱已确认',
      `<p>${escapeHtml(member.name)}，欢迎加入。</p>
       <p>下面这串是你的长期投稿密钥，<strong>只显示这一次</strong>。复制保存好，之后让 AI 用它替你投稿。</p>
       <pre class="key">${escapeHtml(memberKey)}</pre>
       <p>已经在浏览器里登录，可以直接去投稿。</p>`,
    ),
    {
      headers: { 'Set-Cookie': buildCookie(request, 'aec_session', sessionToken, SESSION_MAX_AGE) },
    },
  );
}

// ─── 登录 ───────────────────────────────────────────────────
async function handleCreateSession(request) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!EMAIL_PATTERN.test(email)) return problem(400, '邮箱格式不对');

  const member = await findMemberByEmail(email);
  if (member?.status === 'active') {
    const url = `${siteUrl()}/api/session/verify?t=${sign(
      { m: member.id, p: PURPOSES.login },
      LOGIN_TTL,
    )}`;
    await enqueue(null, {
      dedupeKey: `login:${member.id}:${Math.floor(Date.now() / 600_000)}`,
      to: email,
      ...loginMail({ name: member.name, url }),
    });
  }

  // 无论邮箱是否存在都返回同样的结果，避免被用来探测成员
  return json({ ok: true, message: '如果这个邮箱是成员，登录链接已经发出' });
}

async function handleVerifySession(request) {
  const token = new URL(request.url).searchParams.get('t');
  const payload = verify(token, PURPOSES.login);
  if (!payload?.m)
    return html(page('链接无效', '这个登录链接无效或已过期，请重新获取。'), { status: 410 });

  const member = await findMemberById(payload.m);
  if (member?.status !== 'active')
    return html(page('链接无效', '找不到对应的成员。'), { status: 404 });

  const sessionToken = sign({ m: member.id, p: PURPOSES.session }, SESSION_MAX_AGE);
  return redirect('/submissions/', {
    'Set-Cookie': buildCookie(request, 'aec_session', sessionToken, SESSION_MAX_AGE),
  });
}

async function handleLogout(request) {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie('aec_session') });
}

// ─── 管理员：账号密码登录 ───────────────────────────────────
/**
 * 两种进门方式并存：
 * - 账号密码（推荐）：每人一个账号，密码存 scrypt 哈希，登录后种 7 天会话 cookie
 * - Bearer ADMIN_TOKEN：备用入口，账号系统出问题时用它应急
 *
 * 防暴力猜密码：按「用户名|IP」计数，10 分钟内 5 次就拒绝；再按用户名汇总一次，
 * 防止换 IP 绕过。无论账号存不存在都返回同一句话，避免被探测用户名。
 */
function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  return (forwarded?.split(',')[0] ?? '').trim() || request.headers.get('x-real-ip') || 'unknown';
}

async function handleAdminLogin(request) {
  const body = await readJson(request);
  const username = String(body?.username ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 32);
  const password = String(body?.password ?? '');
  if (!username || !password) return problem(400, '请填账号和密码');

  const ip = clientIp(request);
  const key = `${username}|${ip}`;

  const [byKey, byUser] = await Promise.all([adminLoginCount(key), adminLoginUserCount(username)]);
  if (byKey >= ADMIN_MAX_ATTEMPTS || byUser >= ADMIN_MAX_ATTEMPTS * 4) {
    return problem(429, '尝试次数太多，10 分钟后再试');
  }

  const admin = await findAdminByUsername(username);
  const ok = admin?.status === 'active' && verifyPassword(password, admin.password_hash);

  if (!ok) {
    await adminLoginFailed(key);
    return problem(401, '账号或密码不对');
  }

  await adminLoginClear(key);
  await touchAdminLogin(username);

  const session = sign({ u: admin.username, p: ADMIN_PURPOSE }, ADMIN_SESSION_MAX_AGE);
  return json({ ok: true, username: admin.username, role: admin.role }, 200, {
    'Set-Cookie': buildCookie(request, ADMIN_COOKIE, session, ADMIN_SESSION_MAX_AGE),
  });
}

async function handleAdminLogout(request) {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie(ADMIN_COOKIE) });
}

// ─── 身份回显：页面用它决定显示「已登录」还是身份面板 ────────
async function handleMe(actor) {
  if (!actor) return problem(401, '未登录');
  if (actor.role === 'admin') return json({ ok: true, role: 'admin', member: null });
  return json({
    ok: true,
    role: 'member',
    member: {
      id: actor.member.id,
      name: actor.member.name,
      email: actor.member.email,
    },
  });
}

// ─── 投稿：申请上传 → 完成校验 ─────────────────────────────
async function handleSignUpload(request, actor) {
  const body = await readJson(request);
  const kind = String(body?.kind ?? 'monthly');
  if (kind !== 'monthly') {
    return problem(400, '目前只支持「社群月报」，成员项目与分享的通道还在做');
  }

  const metaResult = validateMonthlyMeta(body?.meta);
  if (!metaResult.ok) return problem(422, '元数据不合格', { issues: metaResult.issues });
  const meta = metaResult.value;

  const quota = await getSubmissionQuota(actor.member.id);
  const daily = Number(quota.daily ?? 0);
  const pending = Number(quota.pending ?? 0);
  if (daily >= DAILY_QUOTA) return problem(429, `24 小时内最多提交 ${DAILY_QUOTA} 份`);
  if (pending >= PENDING_QUOTA) return problem(429, `待审的已有 ${PENDING_QUOTA} 份，先等审核`);

  const providedSha = String(body?.sha256 ?? '').toLowerCase();
  if (providedSha) {
    const dup = await findDuplicateSha(providedSha);
    if (dup) return problem(409, '这份内容和之前提交过的完全相同', { submissionId: dup.id });
  }

  const id = randomId('s');
  const storageKey = pendingKey(id);

  await insertSubmission({
    id,
    memberId: actor.member.id,
    kind,
    meta,
    sha256: providedSha,
    storageKey,
  });

  const signed = await createUploadUrl(storageKey, UPLOAD_TTL);

  return json({
    ok: true,
    submissionId: id,
    storageKey,
    uploadUrl: signed?.url ?? null,
    /** 前端 PUT 时必须原样带这个头，否则 Blob 返回 403 */
    contentType: signed?.contentType ?? null,
    expiresAt: signed?.expiresAt ?? null,
    /** 前端必须在拿到地址后 15 分钟内完成 PUT；本地上传时 uploadUrl 为 null */
    local: signed === null,
  });
}

async function handleCompleteUpload(request, actor, id) {
  const submission = await findSubmissionOwnedBy(id, actor.member.id);
  if (!submission) return problem(404, '找不到这份投稿');
  if (submission.status === 'published') return problem(409, '这一期已经发布了');

  let source = null;

  if (isLocalBlob()) {
    // 本地没有预签名，前端直接把 HTML 放进 JSON
    const body = await readJson(request);
    if (typeof body?.html === 'string') {
      source = body.html;
    } else if (typeof body?.htmlBase64 === 'string') {
      source = Buffer.from(body.htmlBase64, 'base64').toString('utf8');
    }
    if (!source) return problem(400, '缺少 html');
    await putText(submission.storage_key, source);
  } else {
    const form = await readForm(request);
    const file = form?.get('file');
    if (file && typeof file === 'object' && 'text' in file) {
      source = await file.text();
      await putText(submission.storage_key, source);
    }
  }

  const content = source ?? (await getText(submission.storage_key));
  if (!content) return problem(409, '文件读取失败，请重新上传');

  const bytes = new TextEncoder().encode(content).length;
  const digest = sha256(content);
  const checked = validateMonthlyDocument(content, { strict: true, bytes });

  if (!checked.ok) {
    await updateSubmissionAfterCheck(id, {
      meta: { ...submission.meta, lastIssues: checked.issues },
      sha256: digest,
      validated: false,
    });
    await enqueue(null, {
      dedupeKey: `receipt:${id}:fail`,
      to: actor.member.email,
      ...receiptFailMail({ issues: checked.issues, id }),
    });
    return problem(422, '文件不符合约定', { issues: checked.issues, submissionId: id });
  }

  await updateSubmissionAfterCheck(id, { meta: checked.value, sha256: digest, validated: true });

  const previewUrl = `${siteUrl()}/api/preview/${id}?t=${sign(
    { s: id, p: PURPOSES.preview },
    PREVIEW_TTL,
  )}`;

  await enqueue(null, {
    dedupeKey: `receipt:${id}:ok`,
    to: actor.member.email,
    ...receiptOkMail({ meta: checked.value, url: previewUrl, id }),
  });

  return json({ ok: true, submissionId: id, previewUrl, status: 'validated' });
}

// ─── 查询 ───────────────────────────────────────────────────
async function handleListSubmissions(request, actor) {
  const status = new URL(request.url).searchParams.get('status');
  const rows = await listSubmissions({
    memberId: actor.role === 'admin' ? null : actor.member.id,
    status: status || null,
  });

  // 列表里直接给出短期预览地址：成员可能是靠 member_key 进来的，没有 cookie，
  // iframe 带不上 Authorization，所以预览必须走签名参数。
  const submissions = rows.map((row) => ({
    ...row,
    previewUrl: `/api/preview/${row.id}?t=${sign({ s: row.id, p: PURPOSES.preview }, LIST_PREVIEW_TTL)}`,
  }));

  return json({ ok: true, submissions });
}

async function handleGetSubmission(request, actor, id) {
  const submission = await getSubmissionById(id);
  if (!submission) return problem(404, '找不到这份投稿');
  if (actor.role !== 'admin' && submission.member_id !== actor.member.id) {
    return problem(403, '这不是你的投稿');
  }
  return json({ ok: true, submission });
}

// ─── 预览：隔离渲染 ─────────────────────────────────────────
async function handlePreview(request, actor, id) {
  const token = new URL(request.url).searchParams.get('t');
  const signed = verify(token, PURPOSES.preview);

  const submission = await getSubmissionForPreview(id);
  if (!submission) return problem(404, '找不到这份投稿');

  const isOwner = actor?.role === 'member' && actor.member.id === submission.member_id;
  const isAdmin = actor?.role === 'admin';
  if (signed?.s !== id && !isOwner && !isAdmin) {
    return problem(403, '预览链接无效或已过期');
  }

  const content = await getText(submission.storage_key);
  if (!content) return problem(404, '文件还没上传完成');

  return html(content, { headers: SANDBOX_HEADERS });
}

// ─── 内部：发信队列 ─────────────────────────────────────────
async function handleClaimOutbox(request) {
  if (!requireInternal(request)) return problem(401, '内部令牌不对');

  const mail = await claimOutbox();
  return json({ ok: true, mail });
}

async function handleOutboxResult(request, id) {
  if (!requireInternal(request)) return problem(401, '内部令牌不对');

  const body = await readJson(request);
  if (body?.ok) {
    await outboxSent(id);
    return json({ ok: true });
  }

  const result = await outboxFailed(id, String(body?.error ?? '发送失败'));
  return json({ ok: true, ...result });
}

// ─── 内部：Blob 诊断与清理 ─────────────────────────────────
async function handleBlobInfo(request) {
  if (!requireInternal(request)) return problem(401, '内部令牌不对');
  const stores = await listStores();
  const pending = await listKeys('pending/');
  return json({
    ok: true,
    store: optional('BLOB_STORE') || 'aiexpclub',
    local: isLocalBlob(),
    stores,
    pendingFiles: pending.length,
  });
}

async function handleCleanup(request) {
  if (!requireInternal(request)) return problem(401, '内部令牌不对');

  const body = await readJson(request);
  const days = Math.min(Math.max(Number(body?.days ?? 7), 1), 90);

  const stale = await findStaleSubmissions(days);

  let removed = 0;
  for (const row of stale) {
    try {
      await remove(row.storage_key);
      removed += 1;
    } catch (error) {
      console.error(`清理 ${row.storage_key} 失败`, error);
    }
  }

  await abandonSubmissions(stale.map((row) => row.id));

  return json({ ok: true, days, removed, abandoned: stale.length });
}

// ─── 后台：审核发布 ─────────────────────────────────────────
async function handleApprove(request, id) {
  const submission = await findSubmissionForReview(id);
  if (!submission) return problem(404, '找不到这份投稿');
  if (!['validated', 'rejected'].includes(submission.status)) {
    return problem(409, `当前状态是 ${submission.status}，不能发布`);
  }

  const meta = submission.meta;
  if (!meta?.issue) return problem(409, '这份投稿没有期号，无法发布');

  const fileName = monthlyFileName(meta.issue);
  const clash = await findPublishedByIssue(meta.issue, id);
  if (clash) {
    return problem(409, `第 ${meta.issue} 期已经发布过（${clash.id}），请先处理重复期号`);
  }

  const content = await getText(submission.storage_key);
  if (!content) return problem(409, '文件读不到，重新上传后再发布');

  const commit = await commitFile({
    path: `public/monthly/${fileName}`,
    content,
    message: `publish(monthly): ${meta.title} (${id})`,
  });

  const memberEmail = await findMemberEmailById(submission.member_id);
  const publicPath = `/monthly/${fileName}`;

  await markPublished(id, { path: publicPath });

  await enqueue(null, {
    dedupeKey: `published:${id}`,
    to: memberEmail,
    ...publishedMail({ meta, url: `${siteUrl()}${publicPath}` }),
  });

  return json({ ok: true, publishedPath: publicPath, commit: commit.commit });
}

async function handleReject(request, id) {
  const body = await readJson(request);
  const reason = String(body?.reason ?? '').slice(0, 500);

  const updated = await rejectSubmission(id, reason);
  if (!updated) return problem(409, '这份投稿当前不可驳回');

  const memberEmail = await findMemberEmailById(updated.member_id);
  await enqueue(null, {
    dedupeKey: `rejected:${id}:${Date.now()}`,
    to: memberEmail,
    ...rejectedMail({ reason, id }),
  });

  return json({ ok: true, status: 'rejected' });
}

// ─── 管理员：外发队列（没有发信机时的人工投递）────────────────
/**
 * 邮件只进 `mail_outbox`，谁来发是可替换的：国内机器跑 SMTP 是一种，
 * 没有邮箱服务商时就让管理员在这里把链接复制出去（微信、QQ、当面发都算送达）。
 * 所以这一组接口不是「调试工具」，是链路的正式一条通路。
 */
const MAIL_KIND_LABEL = {
  activation: '激活信',
  login: '登录链接',
  receipt: '投稿回执',
  published: '发布通知',
  rejected: '驳回通知',
};

function mailKindOf(dedupeKey) {
  const prefix = String(dedupeKey ?? '').split(':')[0];
  return MAIL_KIND_LABEL[prefix] ?? prefix ?? '其他';
}

async function handleAdminOutbox(request) {
  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'queued';
  const limit = Math.min(Number(url.searchParams.get('limit')) || 30, 100);

  const rows = await listOutbox({ status, limit });

  return json({
    ok: true,
    mails: rows.map((row) => ({ ...row, kind: mailKindOf(row.dedupe_key) })),
  });
}

/** 人工已投递：标成 sent，避免下次看板里再出现同一条 */
async function handleMarkOutboxSent(request, id) {
  const updated = await markOutboxSentByAdmin(id);
  if (!updated) return problem(404, '这封邮件不在待发状态');
  return json({ ok: true });
}

// ─── 页面骨架（激活页与错误页） ─────────────────────────────
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function page(title, body) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} · AIExpClub</title>
<style>
  body { margin: 0; background: #f7f4ee; color: #1f1d1a; font: 16px/1.7 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; }
  main { max-width: 34rem; margin: 0 auto; padding: 4rem 1.25rem; }
  h1 { font-size: 1.5rem; margin: 0 0 1rem; }
  p { margin: 0 0 1rem; }
  .key { padding: 1rem; background: #fff; border: 1px solid #ddd6c9; border-radius: .5rem; word-break: break-all; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .9rem; }
</style>
</head>
<body><main><h1>${escapeHtml(title)}</h1>${body}</main></body>
</html>`;
}

// ─── 路由表 ─────────────────────────────────────────────────
const routes = [
  ['GET', /^\/api\/health$/, (request) => handleHealth(request)],
  ['POST', /^\/api\/members$/, (request) => handleCreateMember(request)],
  ['GET', /^\/api\/members\/verify$/, (request) => handleVerifyMember(request)],
  ['POST', /^\/api\/session$/, (request) => handleCreateSession(request)],
  ['GET', /^\/api\/session\/verify$/, (request) => handleVerifySession(request)],
  ['POST', /^\/api\/session\/logout$/, (request) => handleLogout(request)],
  ['POST', /^\/api\/admin\/login$/, (request) => handleAdminLogin(request)],
  ['POST', /^\/api\/admin\/logout$/, (request) => handleAdminLogout(request)],
  ['GET', /^\/api\/me$/, (_request, actor) => (actor ? handleMe(actor) : problem(401, '未登录'))],
  [
    'POST',
    /^\/api\/uploads\/sign$/,
    (request, actor) => (actor ? handleSignUpload(request, actor) : problem(401, '请先登录')),
  ],
  [
    'POST',
    /^\/api\/uploads\/([\w-]+)\/complete$/,
    (request, actor, id) =>
      actor ? handleCompleteUpload(request, actor, id) : problem(401, '请先登录'),
  ],
  [
    'GET',
    /^\/api\/submissions$/,
    (request, actor) => (actor ? handleListSubmissions(request, actor) : problem(401, '请先登录')),
  ],
  [
    'GET',
    /^\/api\/submissions\/([\w-]+)$/,
    (request, actor, id) =>
      actor ? handleGetSubmission(request, actor, id) : problem(401, '请先登录'),
  ],
  ['GET', /^\/api\/preview\/([\w-]+)$/, (request, actor, id) => handlePreview(request, actor, id)],
  ['POST', /^\/api\/internal\/outbox\/claim$/, (request) => handleClaimOutbox(request)],
  [
    'POST',
    /^\/api\/internal\/outbox\/(\d+)\/sent$/,
    (request, _actor, id) => handleOutboxResult(request, Number(id)),
  ],
  ['GET', /^\/api\/internal\/blob$/, (request) => handleBlobInfo(request)],
  ['POST', /^\/api\/internal\/cleanup$/, (request) => handleCleanup(request)],
  [
    'POST',
    /^\/api\/admin\/submissions\/([\w-]+)\/approve$/,
    (request, actor, id) =>
      actor?.role === 'admin' ? handleApprove(request, id) : problem(403, '需要管理员令牌'),
  ],
  [
    'POST',
    /^\/api\/admin\/submissions\/([\w-]+)\/reject$/,
    (request, actor, id) =>
      actor?.role === 'admin' ? handleReject(request, id) : problem(403, '需要管理员令牌'),
  ],
  [
    'GET',
    /^\/api\/admin\/outbox$/,
    (request, actor) =>
      actor?.role === 'admin' ? handleAdminOutbox(request) : problem(403, '需要管理员令牌'),
  ],
  [
    'POST',
    /^\/api\/admin\/outbox\/(\d+)\/sent$/,
    (request, actor, id) =>
      actor?.role === 'admin'
        ? handleMarkOutboxSent(request, Number(id))
        : problem(403, '需要管理员令牌'),
  ],
];

export default async function onRequest(context) {
  // EdgeOne 把环境变量放在 context.env，先搬进 env 模块再处理请求；
  // 本地 api-dev 传的是 { request }，没有 env，这一步是空操作。
  primeEnv(context?.env);

  const { request } = context;
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { Allow: 'GET, POST, OPTIONS', 'Cache-Control': 'no-store' },
    });
  }

  for (const [method, pattern, handler] of routes) {
    const matched = pathname.match(pattern);
    if (!matched) continue;
    if (request.method !== method) continue;

    try {
      const actor = await resolveActor(request);
      return await handler(request, actor, ...matched.slice(1));
    } catch (error) {
      console.error(`${method} ${pathname} 失败`, error);
      return problem(500, '服务出错了，稍后再试');
    }
  }

  return problem(404, `没有这个接口：${request.method} ${pathname}`);
}

export const onRequestGet = onRequest;
export const onRequestPost = onRequest;
