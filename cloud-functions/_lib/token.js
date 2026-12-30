/**
 * 签名令牌：激活链接、登录链接、预览链接、会话 cookie 全走同一套 HMAC。
 * 不落库，因此天然一次性过期、不用清理表。
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { env } from './env.js';

const secret = () => env('TOKEN_SECRET');

/** 业务用途，写进 payload 的 `p`，防止一种令牌被拿去当另一种用。 */
export const PURPOSES = {
  activate: 'activate',
  login: 'login',
  session: 'session',
  preview: 'preview',
};

export function sign(payload, ttlSeconds) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, e: Date.now() + ttlSeconds * 1000 }),
    'utf8',
  ).toString('base64url');
  const signature = createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verify(token, purpose) {
  if (!token || typeof token !== 'string') return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const expected = createHmac('sha256', secret()).update(body).digest('base64url');
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.e !== 'number' || payload.e < Date.now()) return null;
  if (purpose && payload.p !== purpose) return null;
  return payload;
}

export function randomId(prefix) {
  return `${prefix}_${randomBytes(9)
    .toString('base64url')
    .replace(/[^0-9a-zA-Z]/g, '')}`;
}

/** 成员长期密钥，只在激活时下发一次，库里只存哈希。 */
export function randomMemberKey() {
  return `mk_${randomBytes(24)
    .toString('base64url')
    .replace(/[^0-9a-zA-Z]/g, '')}`;
}

export function hashMemberKey(key) {
  return createHash('sha256').update(key).digest('hex');
}

/** 定长比较，用于比对内部 / 管理员令牌。 */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
