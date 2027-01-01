/**
 * 收稿命令：把成员邮件发来的单文件 HTML 收进仓库。
 *
 * 用法：
 *   npm run accept -- <html 文件路径> [--slug=<目录名>]
 *   npm run accept -- ~/Downloads/我的项目.html --slug=my-project
 *
 * 它做四件事：
 *   1. 读文件、跑 `validatePostDocument`（和构建期同一份规则），元数据不合格直接报字段退出；
 *   2. 按 kind 算出落点：project → public/projects/<slug>/index.html；monthly → public/monthly/monthly-<issue>.html；
 *   3. 目标已存在就拒绝（除非 --force），避免同名项目悄悄覆盖；
 *   4. 打印落点、体积、元数据摘要和后续的 git 命令。
 *
 * 站点是纯静态的：没有账号、没有上传接口、没有审核后台。收稿 = 这一步 + 一次 commit。
 */
import fs from 'node:fs';
import path from 'node:path';

import { META_LIMITS, publishPathOf, validatePostDocument } from '../src/shared/content/meta.ts';

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

const args = process.argv.slice(2);
const flags = new Map(
  args
    .filter((arg) => arg.startsWith('--'))
    .map((arg) => {
      const [key, value = ''] = arg.slice(2).split('=');
      return [key, value];
    }),
);
const source = args.find((arg) => !arg.startsWith('--'));

if (!source) {
  fail('缺少文件路径。用法：npm run accept -- <html 文件路径> [--slug=<目录名>] [--force]');
}

const sourcePath = path.resolve(process.cwd(), source);
if (!fs.existsSync(sourcePath)) fail(`找不到文件：${sourcePath}`);
if (path.extname(sourcePath).toLowerCase() !== '.html') {
  fail('只收单个 HTML 文件。CSS、JS 请内联，图片请用 base64，站点不接收多文件或压缩包。');
}

const html = fs.readFileSync(sourcePath, 'utf8');
const bytes = Buffer.byteLength(html, 'utf8');
if (bytes > META_LIMITS.maxHtmlBytes) {
  fail(
    `文件 ${(bytes / 1024 / 1024).toFixed(1)}MB，超过 ${META_LIMITS.maxHtmlBytes / 1024 / 1024}MB 上限。先压图片，不要拆成多文件。`,
  );
}

// 收稿这一步必须严格：只收单个 HTML，所以外链和同目录相对资源都不算合规——
// 文件进了仓库就只有这一个 HTML，引用任何外部文件都会让页面出现死图。
const result = validatePostDocument(html, { strict: true, bytes });
if (!result.ok) {
  console.error('\n✗ 元数据不合格：\n');
  for (const issue of result.issues) console.error(`  · ${issue.field}：${issue.message}`);
  console.error(
    '\n改好 HTML 里的 <script type="application/json" id="aiexpclub-post"> 再来一次。\n',
  );
  process.exit(1);
}

const meta = result.value;
// `--slug` 必须写成 --slug=<目录名>；只写了 --slug 没给值时直接报错，不要静默忽略
const slugArg = flags.get('slug');
if (slugArg !== undefined && !slugArg.trim()) {
  fail('--slug 需要带值，例如 --slug=my-project。');
}
const slugOverride = slugArg?.trim();
const target = publishPathOf(slugOverride ? { ...meta, slug: slugOverride } : meta);
if (slugOverride && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugOverride)) {
  fail(`--slug="${slugOverride}" 只能包含小写字母、数字和连字符。`);
}
const targetPath = path.resolve(process.cwd(), target.repoPath);

if (fs.existsSync(targetPath) && !flags.has('force')) {
  fail(`${target.repoPath} 已存在。确认要替换就加 --force，或换个 --slug。`);
}

fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.writeFileSync(targetPath, html);

const label = meta.kind === 'monthly' ? '社群月报' : '成员项目';
console.log(`\n✓ 已收录：${label}《${meta.title}》`);
console.log(`  文件    ${path.relative(process.cwd(), targetPath)}`);
console.log(`  体积    ${(bytes / 1024).toFixed(0)} KB`);
console.log(`  署名    ${meta.author}`);
if (meta.tags?.length) console.log(`  标签    ${meta.tags.join(' / ')}`);
console.log(`  上线后  ${target.publicPath}`);
console.log(`
下一步：
  git add "${target.repoPath}"
  git commit -m "content(${meta.kind}): 收录《${meta.title}》"
  git push

push 之后 CI 会跑门禁并部署，构建完成才会出现在列表页。
`);
