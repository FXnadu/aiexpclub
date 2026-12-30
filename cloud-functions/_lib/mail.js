/**
 * 邮件只做「通知」，不做传输。
 *
 * 这里只负责把待发邮件写进 `mail_outbox` 表，真正发信由国内那台机器轮询
 * `POST /api/internal/outbox/claim` 后用企业邮 SMTP 发出（境外函数连 SMTP 常被拦，
 * 且发往 QQ / 163 邮箱的到达率靠国内出口才有保障）。
 *
 * `dedupe_key` 唯一：同一件事只发一封信，重复投递、重试都不会重复打扰用户。
 */
import { query } from './pg.js';
import { siteUrl } from './env.js';

export async function enqueue(client, { dedupeKey, to, subject, body }) {
  const runner = client ?? { query };
  await runner.query(
    `insert into mail_outbox (dedupe_key, to_email, subject, body)
     values ($1, $2, $3, $4)
     on conflict (dedupe_key) do nothing`,
    [dedupeKey, to, subject, body],
  );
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

export function receiptOkMail({ meta, url, id }) {
  return {
    subject: `【AIExpClub】已收到：${meta.title}`,
    body:
      `已收到你的投稿，格式校验通过，进入待审队列。\n\n` +
      `标题：${meta.title}\n` +
      `期号：${meta.issue}\n` +
      `编号：${id}\n\n` +
      `预览（确认无误后回复本邮件或在后台放行）：\n${url}\n\n` +
      `预览地址 7 天内有效。` +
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
      `字段规范见 ${siteUrl()}/skills/aiexpclub-monthly-report/` +
      footer(),
  };
}

export function publishedMail({ meta, url }) {
  return {
    subject: `【AIExpClub】已发布：${meta.title}`,
    body:
      `你的这一期已经发布上线：\n\n` +
      `${url}\n\n` +
      `标题：${meta.title}\n` +
      `期号：${meta.issue}\n` +
      `发布日：${meta.date}` +
      footer(),
  };
}

export function rejectedMail({ reason, id }) {
  return {
    subject: '【AIExpClub】投稿未通过审核',
    body:
      `这一期没有通过审核。\n\n` +
      `原因：${reason || '未说明'}\n` +
      `编号：${id}\n\n` +
      `改完可以重新提交，编号不变。` +
      footer(),
  };
}
