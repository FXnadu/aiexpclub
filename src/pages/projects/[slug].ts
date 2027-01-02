// 成员项目详情页路由（仅开发服务使用）。
//
// 项目本体是 `public/projects/<slug>/` 里的一个静态文件夹（index.html + 素材），
// 由管理员解压 zip 后放进来，构建时原样复制到 dist/，线上由静态托管直接命中。
// 但 `astro dev` 不走 public/ 的 index.html，直接请求 /projects/<slug>/ 会 404，
// 所以这里原样返回那份 index.html，让本地预览和线上一致。
//
// 项目页是独立页面：不套站内页头页脚、不加载站内 JS、不重写内容。
import fs from 'node:fs';
import path from 'node:path';
import type { APIRoute } from 'astro';

/** 只放行符合 slug 规则的目录名，防止拼路径时越级。 */
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 构建期把每个项目目录都生成一个端点；线上静态托管会直接命中 index.html，这里只是兜底。 */
export function getStaticPaths() {
  const dir = path.join(process.cwd(), 'public', 'projects');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SLUG.test(entry.name))
    .map((entry) => ({ params: { slug: entry.name } }));
}

export const GET: APIRoute = ({ params }) => {
  const slug = params.slug ?? '';
  if (!SLUG.test(slug)) {
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  }

  const entry = path.join(process.cwd(), 'public', 'projects', slug, 'index.html');
  if (!fs.existsSync(entry) || !fs.statSync(entry).isFile()) {
    return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
  }

  const html = fs.readFileSync(entry, 'utf8');
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
};
