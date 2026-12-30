/**
 * HTTP 小工具：统一 JSON 形状、cookie 读写、错误返回。
 * 所有接口返回 `{ ok: true, ... }` 或 `{ ok: false, message, issues? }`。
 */

const NO_STORE = 'no-store';

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': NO_STORE,
      ...headers,
    },
  });
}

export function problem(status, message, extra = {}) {
  return json({ ok: false, message, ...extra }, status);
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function readForm(request) {
  try {
    return await request.formData();
  } catch {
    return null;
  }
}

export function redirect(location, headers = {}) {
  return new Response(null, { status: 302, headers: { Location: location, ...headers } });
}

export function html(body, { status = 200, headers = {} } = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': NO_STORE,
      'X-Robots-Tag': 'noindex, nofollow',
      ...headers,
    },
  });
}

/** 投稿内容的隔离头：沙箱成不透明源，脚本能跑但拿不到本站 cookie。 */
/** 预览用的隔离头：sandbox 把文档打成不透明源，脚本能跑但读不到本站 cookie 与 DOM。
 *  改这段 CSP 时要同步改 edgeone.json 里 `/monthly/*-*.html` 的三条 headers。 */
export const SANDBOX_HEADERS = {
  'Content-Security-Policy':
    "sandbox allow-scripts allow-forms allow-popups; default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:; script-src 'unsafe-inline'; base-uri 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function readCookie(request, name) {
  const raw = request.headers.get('cookie');
  if (!raw) return undefined;
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return undefined;
}

export function buildCookie(request, name, value, maxAgeSeconds) {
  const secure = new URL(request.url).protocol === 'https:';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function bearer(request) {
  const header = request.headers.get('authorization');
  if (!header) return undefined;
  const matched = header.match(/^Bearer\s+(.+)$/i);
  return matched ? matched[1].trim() : undefined;
}
