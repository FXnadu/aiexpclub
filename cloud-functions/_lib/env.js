/**
 * 环境变量读取。所有密钥只走 EdgeOne 项目的环境变量，不落仓库。
 *
 * EdgeOne 的 Node Functions 把变量挂在 `context.env`（不一定同步到 `process.env`），
 * 所以入口每次请求先 `primeEnv(context.env)` 搬进来，这里再统一按名字取；
 * 本地 `npm run api:dev` 不调 primeEnv，直接读 `process.env`。
 */
const overrides = new Map();

/** 由入口在请求开始时调用；`context.env` 为空时保持原行为 */
export function primeEnv(source) {
  if (!source) return;
  try {
    for (const [key, value] of Object.entries(source)) {
      if (typeof value === 'string' && value !== '') overrides.set(key, value);
    }
  } catch {
    // context.env 不可枚举时静默跳过，退回 process.env
  }
}

function read(name) {
  if (overrides.has(name)) return overrides.get(name);
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

export function env(name, fallback) {
  const value = read(name);
  if (value !== undefined) return value;
  if (fallback !== undefined) return fallback;
  throw new Error(`缺少环境变量 ${name}`);
}

export function optional(name) {
  return read(name);
}

export const siteUrl = () => env('SITE_URL', 'https://www.aiexpclub.com').replace(/\/+$/, '');

/** 本地开发模式：Blob 落磁盘、跳过直传。 */
export const isLocalBlob = () => Boolean(read('LOCAL_BLOB_DIR'));
