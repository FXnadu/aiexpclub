/**
 * 本地跑投稿 API，不用等 EdgeOne。
 *
 *   npm run api:dev
 *
 * 前置：`.env.local` 里有 AEC_DATA_URL、AEC_DATA_SECRET_KEY、TOKEN_SECRET、INTERNAL_TOKEN、ADMIN_TOKEN，
 * 以及 `LOCAL_BLOB_DIR`（指向仓库外的一个目录，别放 public/ 下）。
 * 这样上传、校验、预览、回执入库整条链都能在 Windows 上跑通，
 * 唯一不发的是邮件本身——待发邮件会停在 mail_outbox 表里，用 SQL 就能看到。
 */
import { Buffer } from 'node:buffer';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch {
  console.warn('[api:dev] 没有 .env.local，按现有环境变量启动');
}

if (!process.env.LOCAL_BLOB_DIR) {
  console.warn('[api:dev] 未设置 LOCAL_BLOB_DIR，上传会尝试连真实 Blob（本地会失败）');
}

const { default: handler } = await import('../cloud-functions/api/[[default]].js');

const port = Number(process.env.PORT || 8787);

const server = createServer(async (req, res) => {
  const url = `http://${req.headers.host ?? `localhost:${port}`}${req.url}`;

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }

  const chunks = [];
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    for await (const chunk of req) chunks.push(chunk);
  }
  const body = Buffer.concat(chunks);

  let response;
  try {
    const request = new Request(url, {
      method: req.method,
      headers,
      body: body.length > 0 ? body : undefined,
    });
    // 和线上一样把 env 一起传进去，本地就能验证 primeEnv(context.env) 这条路径
    response = await handler({ request, env: process.env });
  } catch (error) {
    console.error('[api:dev] 处理失败', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, message: String(error) }));
    return;
  }

  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    if (key.toLowerCase() === 'set-cookie') continue;
    res.setHeader(key, value);
  }
  const cookies = response.headers.getSetCookie?.() ?? [];
  if (cookies.length > 0) res.setHeader('Set-Cookie', cookies);

  const payload = Buffer.from(await response.arrayBuffer());
  console.log(`[api:dev] ${req.method} ${req.url} → ${response.status}`);
  res.end(payload);
});

server.listen(port, () => {
  console.log(`[api:dev] 监听 http://localhost:${port}/api/health`);
});
