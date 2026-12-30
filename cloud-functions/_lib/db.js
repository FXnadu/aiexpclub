/**
 * EdgeOne Makers PostgreSQL（Data API）数据访问层。
 *
 * 平台托管库不提供 `postgres://` 连接串，只能通过 HTTPS Data API（PostgREST 协议）
 * 读写。这里用官方 `@edgeone/makers-pg` 封装出和原来 `pg` 版本一样的几个函数，
 * 上层接口代码不用关心底层是 TCP 还是 HTTPS。
 *
 * 两个变量由「绑定数据库」注入，前缀 AEC_DATA：
 *   AEC_DATA_URL          Data API 地址
 *   AEC_DATA_SECRET_KEY   私钥，跳过 RLS，只能在服务端用
 *
 * 比起直连，有两条限制要记住：
 * - 单次请求只能是一条语句，多步操作写成 SQL 函数 + rpc（见 db/migrations/0002_functions.sql）
 * - 没有事务，「查了再改」的地方用带条件的 update + returning 拿结果
 */
import { createClient } from '@edgeone/makers-pg';

import { optional } from './env.js';

export const DB_PREFIX = 'AEC_DATA';
export const DB_URL_KEY = `${DB_PREFIX}_URL`;
export const DB_SECRET_KEY_KEY = `${DB_PREFIX}_SECRET_KEY`;

let client = null;

/** 把 Data API 的 { data, error } 转成抛错，调用处写起来和原来一样 */
async function run(builder) {
  const { data, error } = await builder;
  if (error) {
    const err = new Error(`${error.code ?? 'DB'}: ${error.message}`);
    err.code = error.code;
    throw err;
  }
  return data;
}

function getClient() {
  if (client) return client;

  const url = optional(DB_URL_KEY);
  const key = optional(DB_SECRET_KEY_KEY);
  if (!url || !key) {
    throw new Error(
      `缺少 ${DB_URL_KEY} / ${DB_SECRET_KEY_KEY}：请在控制台把数据库绑定到本项目，变量前缀填 AEC_DATA`,
    );
  }
  client = createClient(url, key);
  return client;
}

export async function rpc(name, args) {
  return run(getClient().rpc(name, args));
}

// ─── 成员 ───────────────────────────────────────────────────
export async function findMemberByEmail(email) {
  return run(
    getClient().from('members').select('id, email, name, status').eq('email', email).maybeSingle(),
  );
}

export async function findMemberById(id) {
  return run(
    getClient().from('members').select('id, email, name, status').eq('id', id).maybeSingle(),
  );
}

export async function findActiveMemberByKeyHash(keyHash) {
  return run(
    getClient()
      .from('members')
      .select('id, email, name, status')
      .eq('key_hash', keyHash)
      .eq('status', 'active')
      .maybeSingle(),
  );
}

export async function insertMember({ id, email, name }) {
  await run(getClient().from('members').insert({ id, email, name }).select('id'));
}

export async function updateMemberName(id, name) {
  await run(getClient().from('members').update({ name }).eq('id', id).select('id'));
}

export async function activateMember(id, keyHash) {
  await run(
    getClient()
      .from('members')
      .update({ status: 'active', key_hash: keyHash, activated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id'),
  );
}

/** 只激活账号、不发密钥：新流程里成员用邮箱直接投稿，不再需要 mk_ */
export async function activateMemberOnly(id) {
  await run(
    getClient()
      .from('members')
      .update({ status: 'active', activated_at: new Date().toISOString() })
      .eq('id', id)
      .select('id'),
  );
}

/** 记录最近一次投稿时间（限流用） */
export async function touchMemberSubmit(id) {
  await run(
    getClient()
      .from('members')
      .update({ last_submit_at: new Date().toISOString() })
      .eq('id', id)
      .select('id'),
  );
}

export async function findMemberEmailById(id) {
  const row = await run(getClient().from('members').select('email').eq('id', id).maybeSingle());
  return row?.email ?? '';
}

// ─── 投稿 ───────────────────────────────────────────────────
export async function getSubmissionQuota(memberId) {
  const rows = await rpc('submission_quota', { p_member_id: memberId });
  return Array.isArray(rows) ? (rows[0] ?? { daily: 0, pending: 0, is_active: false }) : rows;
}

export async function findDuplicateSha(sha256) {
  return run(
    getClient()
      .from('submissions')
      .select('id')
      .eq('sha256', sha256)
      .neq('status', 'rejected')
      .limit(1)
      .maybeSingle(),
  );
}

export async function insertSubmission({
  id,
  memberId,
  kind,
  meta,
  sha256,
  storageKey,
  packageFormat = 'html',
  originalName = '',
}) {
  await run(
    getClient()
      .from('submissions')
      .insert({
        id,
        member_id: memberId,
        kind,
        meta,
        sha256,
        storage_key: storageKey,
        package_format: packageFormat,
        original_name: originalName,
      })
      .select('id'),
  );
}

export async function findSubmissionOwnedBy(id, memberId) {
  return run(
    getClient()
      .from('submissions')
      .select('*')
      .eq('id', id)
      .eq('member_id', memberId)
      .maybeSingle(),
  );
}

export async function updateSubmissionAfterCheck(id, { meta, sha256, validated }) {
  const patch = { meta, sha256 };
  if (validated) {
    patch.status = 'validated';
    patch.validated_at = new Date().toISOString();
  }
  await run(getClient().from('submissions').update(patch).eq('id', id).select('id'));
}

const LIST_COLUMNS =
  'id, member_id, kind, meta, status, published_path, reject_reason, created_at, package_format, original_name';

export async function listSubmissions({ memberId, status, limit = 100 }) {
  let q = getClient()
    .from('submissions')
    .select(LIST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (memberId) q = q.eq('member_id', memberId);
  if (status) q = q.eq('status', status);
  return run(q);
}

export async function getSubmissionById(id) {
  return run(getClient().from('submissions').select(LIST_COLUMNS).eq('id', id).maybeSingle());
}

export async function getSubmissionForPreview(id) {
  return run(
    getClient().from('submissions').select('storage_key, member_id').eq('id', id).maybeSingle(),
  );
}

/** 期号存在 meta jsonb 里，SDK 的筛选器到不了 jsonb 内部，走 SQL 函数 */
export async function findPublishedByIssue(issue, excludeId) {
  const rows = await rpc('published_by_issue', { p_issue: issue, p_exclude_id: excludeId });
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

/** 同一发布路径是否已有别的投稿占用（slug 冲突） */
export async function findPublishedByPath(publishedPath, excludeId) {
  const rows = await run(
    getClient()
      .from('submissions')
      .select('id')
      .eq('published_path', publishedPath)
      .neq('status', 'rejected')
      .neq('id', excludeId)
      .limit(1),
  );
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

export async function findSubmissionForReview(id) {
  return run(getClient().from('submissions').select('*').eq('id', id).maybeSingle());
}

/** 一次审核：激活成员 + 投稿标记 approved。返回 null 表示投稿状态不允许 */
export async function approveWithMember(id, reviewer = 'admin') {
  const rows = await rpc('approve_with_member', { p_submission_id: id, p_reviewer: reviewer });
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

/** 管理员替换压缩包：把后台处理好的 zip 重新写入同一个 storage key */
export async function updateSubmissionPackage(id, { storageKey, sha256, packageFormat }) {
  await run(
    getClient()
      .from('submissions')
      .update({ storage_key: storageKey, sha256, package_format: packageFormat })
      .eq('id', id)
      .select('id'),
  );
}

export async function markPublished(id, { path, reviewer = 'admin' }) {
  await run(
    getClient()
      .from('submissions')
      .update({
        status: 'published',
        published_path: path,
        reviewed_at: new Date().toISOString(),
        reviewed_by: reviewer,
      })
      .eq('id', id)
      .select('id'),
  );
}

export async function rejectSubmission(id, reason) {
  return run(
    getClient()
      .from('submissions')
      .update({
        status: 'rejected',
        reject_reason: reason,
        reviewed_at: new Date().toISOString(),
        reviewed_by: 'admin',
      })
      .eq('id', id)
      .in('status', ['validated', 'approved'])
      .select('id, member_id')
      .maybeSingle(),
  );
}

// ─── 邮件队列 ───────────────────────────────────────────────
/** on conflict 属于多步语义，SDK 没有，走 SQL 函数 */
export async function enqueueMail({ dedupeKey, to, subject, body }) {
  await rpc('enqueue_mail', {
    p_dedupe_key: dedupeKey,
    p_to: to,
    p_subject: subject,
    p_body: body,
  });
}

const OUTBOX_COLUMNS =
  'id, dedupe_key, to_email, subject, body, status, attempts, last_error, created_at';

export async function listOutbox({ status, limit }) {
  let q = getClient()
    .from('mail_outbox')
    .select(OUTBOX_COLUMNS)
    .order('id', { ascending: false })
    .limit(limit);
  if (status !== 'all') q = q.eq('status', status);
  return run(q);
}

/** 领取要用 for update skip locked，只能写成 SQL 函数 */
export async function claimOutbox() {
  const rows = await rpc('claim_mail');
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

/** 人工标记已投递：带状态条件的 update，拿 returning 判断是否命中 */
export async function markOutboxSentByAdmin(id) {
  const rows = await run(
    getClient()
      .from('mail_outbox')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', id)
      .in('status', ['queued', 'sending', 'failed'])
      .select('id'),
  );
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

export async function outboxSent(id) {
  await run(
    getClient()
      .from('mail_outbox')
      .update({ status: 'sent', sent_at: new Date().toISOString(), last_error: null })
      .eq('id', id)
      .select('id'),
  );
}

export async function outboxFailed(id, message) {
  const rows = await rpc('fail_mail', { p_id: id, p_error: message });
  return Array.isArray(rows) ? (rows[0] ?? null) : rows;
}

// ─── 管理员账号 ─────────────────────────────────────────────
export async function findAdminByUsername(username) {
  return run(
    getClient()
      .from('admins')
      .select('username, password_hash, role, status')
      .eq('username', username)
      .maybeSingle(),
  );
}

export async function touchAdminLogin(username) {
  await run(
    getClient()
      .from('admins')
      .update({ last_login_at: new Date().toISOString() })
      .eq('username', username)
      .select('username'),
  );
}

/** 登录失败计数：返回窗口内累计次数 */
export async function adminLoginFailed(key) {
  const rows = await rpc('admin_login_failed', { p_key: key });
  return Array.isArray(rows) ? (rows[0] ?? 0) : rows;
}

export async function adminLoginCount(key) {
  const rows = await rpc('admin_login_count', { p_key: key });
  return Number(Array.isArray(rows) ? (rows[0] ?? 0) : rows);
}

export async function adminLoginUserCount(username) {
  const rows = await rpc('admin_login_user_count', { p_username: username });
  return Number(Array.isArray(rows) ? (rows[0] ?? 0) : rows);
}

export async function adminLoginClear(key) {
  await rpc('admin_login_clear', { p_key: key });
}

// ─── 清理 ───────────────────────────────────────────────────
export async function findStaleSubmissions(days) {
  const rows = await rpc('stale_submissions', { p_days: days });
  return Array.isArray(rows) ? rows : [];
}

export async function abandonSubmissions(ids) {
  if (ids.length === 0) return;
  await run(
    getClient().from('submissions').update({ status: 'abandoned' }).in('id', ids).select('id'),
  );
}
