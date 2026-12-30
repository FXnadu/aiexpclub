/**
 * 邮件只做「通知」，不做传输。
 *
 * 这里只负责把待发邮件写进 `mail_outbox` 表，真正发信由国内那台机器轮询
 * `POST /api/internal/outbox/claim` 后用企业邮 SMTP 发出（境外函数连 SMTP 常被拦，
 * 且发往 QQ / 163 邮箱的到达率靠国内出口才有保障）。
 *
 * `dedupe_key` 唯一：同一件事只发一封信，重复投递、重试都不会重复打扰用户。
 */
import { enqueueMail } from './db.js';
import { siteUrl } from './env.js';

export async function enqueue(_client, { dedupeKey, to, subject, body }) {
  await enqueueMail({ dedupeKey, to, subject, body });
}

const footer = () => `\n\n——\nAIExpClub（AI 探索俱乐部）\n${siteUrl()}\n`;

export function activationMail({ name, url }) {
  return {
    subject: '【AIExpClub】请确认你的邮箱',
    body:
      `你好${name ? ` ${name}` : ''}：\n\n` +
      `点下面这个链接完成邮箱确认，之后就能用这个邮箱投稿：\n\n` +
      `${url}\n\n` +
      `链接 30 天内有效，只能用一次。\n\n` +
      `如果这不是你发起的，忽略本邮件即可。` +
      footer(),
  };
}

export function loginMail({ name, url }) {
  return {
    subject: '【AIExpClub】登录链接',
    body:
      `你好${name ? ` ${name}` : ''}：\n\n` +
      `点下面这个链接登录，10 分钟内有效：\n\n` +
      `${url}\n\n` +
      `如果这不是你发起的，忽略本邮件即可。` +
      footer(),
  };
}

const KIND_TEXT = { monthly: '月报', share: '分享', project: '项目' };

export function receiptOkMail({ meta, url, id }) {
  const kindText = KIND_TEXT[meta.kind] ?? '投稿';
  return {
    subject: `【AIExpClub】已收到：${meta.title}`,
    body:
      `已收到你的${kindText}投稿，格式校验通过，进入待审队列。\n\n` +
      `标题：${meta.title}\n` +
      `编号：${id}\n\n` +
      (url ? `预览（确认无误后回复本邮件或在后台放行）：\n${url}\n\n预览地址 7 天内有效。\n` : '') +
      footer(),
  };
}

export function receiptFailMail({ issues, id }) {
  const lines = issues.map((issue) => `- ${issue.field}：${issue.message}`).join('\n');
  return {
    subject: '【AIExpClub】投稿没通过校验，请按下面改',
    body:
      `收到你的文件，但有几处不符合约定：\n\n` +
      `${lines}\n\n` +
      `编号：${id}\n` +
      `改完重新提交即可，编号不变。\n\n` +
      `字段规范见 ${siteUrl()}/skills/aiexpclub-post/` +
      footer(),
  };
}

export function publishedMail({ meta, url }) {
  const kindText = KIND_TEXT[meta.kind] ?? '投稿';
  return {
    subject: `【AIExpClub】已发布：${meta.title}`,
    body:
      `你的${kindText}已经发布上线：\n\n` +
      `${url}\n\n` +
      `标题：${meta.title}\n` +
      (meta.kind === 'monthly' ? `期号：${meta.issue}\n发布日：${meta.date}\n` : '') +
      footer(),
  };
}

export function rejectedMail({ reason, id }) {
  return {
    subject: '【AIExpClub】投稿未通过审核',
    body:
      `这一份投稿没有通过审核。\n\n` +
      `原因：${reason || '未说明'}\n` +
      `编号：${id}\n\n` +
      `改完可以重新提交，编号不变。` +
      footer(),
  };
}
