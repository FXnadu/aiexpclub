/**
 * 收稿命令：把一份成员投稿收进仓库。
 *
 * 用法：
 *   npm run accept -- <稿件.zip>   [--slug=<目录名>] [--force]
 *   npm run accept -- <文件夹>     [--slug=<目录名>] [--force]
 *   npm run accept -- <单个.html>  [--slug=<目录名>] [--force]
 *
 * 投稿的落地形态是「一个文件夹」：`index.html` + 素材（图片、字体、CSS、JS），
 * 全部用相对路径引用，整个文件夹落到 `public/projects/<slug>/`，构建期扫目录就认出来。
 * 所以成员最省事的写法是打一个 zip 发过来——这里负责解包、验元数据、核对素材，
 * 然后把他的文件原样搬进仓库，不改他的 HTML、不要求 base64。
 *
 * 它做五件事：
 *   1. 解包到临时目录（或直接用传进来的文件夹），找到入口 index.html；
 *   2. 跑 `validatePostDocument`（和构建期同一份规则）的严格模式，元数据不合格直接报字段退出；
 *   3. 核对页面引用的素材是否真的在文件夹里、有没有多余 HTML、体积与文件数是否超标；
 *   4. 按 kind 算出落点：project → public/projects/<slug>/（整个文件夹）；
 *      monthly → public/monthly/monthly-<issue>.html（管理员才投，单文件）；
 *   5. 目标已存在就拒绝（除非 --force），避免同名项目悄悄覆盖。
 *
 * 站点是纯静态的：没有账号、没有上传接口、没有审核后台。收稿 = 这一步 + 一次 commit。
 *
 * 注意：`src/features/projects/lib/package.ts` 里有同一套素材体检，那是构建期用的。
 * 两边都从 `META_LIMITS` 取上限，改规则先改 `src/shared/content/meta.ts`。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  META_LIMITS,
  classifyRef,
  collectAssetRefs,
  publishPathOf,
  validatePostDocument,
} from '../src/shared/content/meta.ts';

/** 想在静态托管上执行的玩意儿、以及嵌套压缩包，一律不收。 */
const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.msi',
  '.bat',
  '.cmd',
  '.com',
  '.scr',
  '.ps1',
  '.vbs',
  '.jar',
  '.app',
  '.dmg',
  '.apk',
  '.iso',
  '.sh',
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.cgi',
  '.zip',
  '.rar',
  '.7z',
  '.gz',
  '.tar',
]);

/** 系统自动生成的垃圾文件，直接丢掉，不打扰用户。 */
const JUNK_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);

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
  fail(
    '缺少文件路径。用法：npm run accept -- <稿件.zip | 文件夹 | 单个.html> [--slug=<目录名>] [--force]',
  );
}

const sourcePath = path.resolve(process.cwd(), source);
if (!fs.existsSync(sourcePath)) fail(`找不到文件：${sourcePath}`);

const sourceStat = fs.statSync(sourcePath);
const isZip = sourceStat.isFile() && path.extname(sourcePath).toLowerCase() === '.zip';
const isDir = sourceStat.isDirectory();
const isHtml = sourceStat.isFile() && path.extname(sourcePath).toLowerCase() === '.html';

if (!isZip && !isDir && !isHtml) {
  fail('只收 .zip 压缩包、文件夹，或自包含的单个 .html。先打成 zip 再来。');
}

/** 解包到临时目录并返回该目录；失败就抛。 */
function unzip(archive) {
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'aiexpclub-accept-'));
  try {
    // Windows 10+ 与 macOS 自带的 tar 都是 bsdtar，能直接解 zip
    execFileSync('tar', ['-xf', archive, '-C', dest], { stdio: 'ignore' });
    return dest;
  } catch {
    // 退回系统自带的解压工具
  }
  try {
    if (process.platform === 'win32') {
      execFileSync(
        'powershell',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `Expand-Archive -LiteralPath "${archive}" -DestinationPath "${dest}" -Force`,
        ],
        { stdio: 'ignore' },
      );
    } else {
      execFileSync('unzip', ['-q', archive, '-d', dest], { stdio: 'ignore' });
    }
    return dest;
  } catch (error) {
    fs.rmSync(dest, { recursive: true, force: true });
    fail(
      `解压失败：${String(error.message ?? error)}。换一个压缩工具重打（建议 zip，不要 rar/7z）。`,
    );
  }
}

/**
 * 找到项目的根目录与入口 HTML。
 * 允许两种常见结构：zip 根目录直接放 index.html，或只有一个子文件夹（成员习惯先建一个文件夹再压）。
 */
function locateEntry(dir, depth = 0) {
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== '__MACOSX');
  const files = entries.filter((entry) => entry.isFile());
  const dirs = entries.filter((entry) => entry.isDirectory());

  const index = files.find((entry) => entry.name.toLowerCase() === 'index.html');
  if (index) return { root: dir, entry: path.join(dir, index.name) };

  const htmls = files.filter((entry) => entry.name.toLowerCase().endsWith('.html'));
  if (htmls.length === 1) return { root: dir, entry: path.join(dir, htmls[0].name) };

  if (depth < 2 && dirs.length === 1) return locateEntry(path.join(dir, dirs[0].name), depth + 1);
  return null;
}

/** 递归列出文件，顺手把系统垃圾文件清掉（只在临时解包目录里清，别动用户自己的文件夹），返回相对路径。 */
function listFiles(root, cleanup = false) {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '__MACOSX' || entry.name === '.git') {
          if (cleanup) fs.rmSync(full, { recursive: true, force: true });
          continue;
        }
        walk(full);
        continue;
      }
      if (JUNK_FILES.has(entry.name) || entry.name.startsWith('._')) {
        if (cleanup) fs.rmSync(full, { force: true });
        continue;
      }
      if (entry.isSymbolicLink()) {
        fail(`包里含符号链接（${path.relative(root, full)}），不收。请重新打包。`);
      }
      out.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return out;
}

/** 把页面里的相对引用解析成文件夹内的绝对路径；解析不出去的一律当缺失。 */
function resolveInFolder(root, ref) {
  let decoded;
  try {
    decoded = decodeURIComponent(ref);
  } catch {
    return null;
  }
  const full = path.resolve(root, decoded);
  const rel = path.relative(root, full);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

/** 单文件稿件：读文件、查体积、跑严格校验。 */
function readSingleFileHtml(file) {
  const html = fs.readFileSync(file, 'utf8');
  const bytes = Buffer.byteLength(html, 'utf8');
  if (bytes > META_LIMITS.maxHtmlBytes) {
    fail(
      `文件 ${(bytes / 1024 / 1024).toFixed(1)}MB，超过 ${META_LIMITS.maxHtmlBytes / 1024 / 1024}MB 上限。带素材的稿子请打成 zip，素材不用压成 base64。`,
    );
  }
  return { html, bytes };
}

// 1. 拿到「项目根目录 + 入口 + HTML」
let workDir = null;
let projectRoot = null;
let entryPath = null;
let html = '';

if (isHtml) {
  entryPath = sourcePath;
  html = readSingleFileHtml(sourcePath).html;
} else {
  workDir = isZip ? unzip(sourcePath) : null;
  const scanned = isDir ? sourcePath : workDir;
  const found = locateEntry(scanned);
  if (!found) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(
      '在包里找不到入口页：需要 index.html，或整个包里只有一个 .html。建议结构：<文件夹>/index.html + <文件夹>/assets/*。',
    );
  }
  projectRoot = found.root;
  entryPath = found.entry;
  html = readSingleFileHtml(entryPath).html;
}

// 2. 元数据校验（严格模式；项目允许同目录素材，单文件稿不允许）
const result = validatePostDocument(html, {
  strict: true,
  bytes: Buffer.byteLength(html, 'utf8'),
  allowLocalAssets: !isHtml,
});

if (!result.ok) {
  if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
  console.error('\n✗ 元数据不合格：\n');
  for (const issue of result.issues) console.error(`  · ${issue.field}：${issue.message}`);
  console.error(
    '\n改好 HTML 里的 <script type="application/json" id="aiexpclub-post"> 再来一次。\n',
  );
  process.exit(1);
}

const meta = result.value;

// 月报是单文件：它挂在 public/monthly/ 下，旁边没有自己的目录放素材
if (meta.kind === 'monthly' && !isHtml) {
  if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
  fail('月报只收单个 .html（素材必须内联），不要打成压缩包。');
}

// `--slug` 必须写成 --slug=<目录名>；只写了 --slug 没给值时直接报错，不要静默忽略
const slugArg = flags.get('slug');
if (slugArg !== undefined && !slugArg.trim()) {
  fail('--slug 需要带值，例如 --slug=my-project。');
}
const slugOverride = slugArg?.trim();
if (slugOverride && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slugOverride)) {
  fail(`--slug="${slugOverride}" 只能包含小写字母、数字和连字符。`);
}

const target = publishPathOf(slugOverride ? { ...meta, slug: slugOverride } : meta);
const targetPath = path.resolve(process.cwd(), target.repoPath);

// 3. 文件夹体检：素材是否齐全、有没有多余 HTML、体积与文件数
if (meta.kind === 'project' && !isHtml) {
  const files = listFiles(projectRoot, Boolean(workDir));

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (BLOCKED_EXTENSIONS.has(ext)) {
      if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
      fail(`包里带了不收的文件类型（${file}）。站点只挂静态页面，不放可执行文件与嵌套压缩包。`);
    }
  }

  const extraHtml = files.filter(
    (file) => file.toLowerCase().endsWith('.html') && file.toLowerCase() !== 'index.html',
  );
  if (extraHtml.length > 0) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(
      `除了入口页还有 ${extraHtml.length} 个 HTML（${extraHtml.slice(0, 5).join('、')}）。目前只支持单页介绍：其余页面请合成一份，或给外链。`,
    );
  }

  let bytes = 0;
  for (const file of files) bytes += fs.statSync(path.join(projectRoot, file)).size;
  if (files.length > META_LIMITS.maxPackageFiles) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(`文件夹里有 ${files.length} 个文件，超过 ${META_LIMITS.maxPackageFiles} 个上限。`);
  }
  if (bytes > META_LIMITS.maxPackageBytes) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(
      `文件夹共 ${(bytes / 1024 / 1024).toFixed(1)}MB，超过 ${
        META_LIMITS.maxPackageBytes / 1024 / 1024
      }MB 上限。先压一压图片，别把素材转成 base64（那样只会更大）。`,
    );
  }

  const referenced = collectAssetRefs(html);
  if (meta.avatar && classifyRef(meta.avatar) === 'local') {
    referenced.push(meta.avatar.split(/[?#]/)[0]);
  }
  const missing = [...new Set(referenced)].filter((ref) => {
    const full = resolveInFolder(projectRoot, ref);
    return !full || !fs.existsSync(full) || !fs.statSync(full).isFile();
  });
  if (missing.length > 0) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(
      `页面引用了 ${missing.length} 个文件夹里没有的素材，上线会是死图：${missing
        .slice(0, 8)
        .join('、')}。把这些文件一起打进包里，或用 base64 内联。`,
    );
  }

  // 落点是文件夹：publishPathOf 给的是 `<slug>/index.html`，取它的父目录
  const targetDir = path.dirname(targetPath);
  if (fs.existsSync(targetDir) && !flags.has('force')) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(`${targetDir.replace(/\\/g, '/')} 已存在。确认要替换就加 --force，或换个 --slug。`);
  }

  // 4. 落地：整个文件夹搬进 public/projects/<slug>/，入口统一叫 index.html
  if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of files) {
    const from = path.join(projectRoot, file);
    const to = path.join(targetDir, file);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
  }
  const entryRel = path.relative(projectRoot, entryPath).split(path.sep).join('/');
  if (entryRel !== 'index.html') {
    fs.renameSync(path.join(targetDir, entryRel), path.join(targetDir, 'index.html'));
  }

  if (workDir) fs.rmSync(workDir, { recursive: true, force: true });

  console.log(`\n✓ 已收录：成员项目《${meta.title}》`);
  console.log(`  目录    ${target.repoPath.replace(/\/index\.html$/, '/')}`);
  console.log(`  文件    ${files.length} 个，共 ${(bytes / 1024).toFixed(0)} KB`);
  console.log(`  署名    ${meta.author}`);
  if (meta.tags?.length) console.log(`  标签    ${meta.tags.join(' / ')}`);
  console.log(`  上线后  ${target.publicPath}`);
  console.log(`
下一步：
  git add "${target.repoPath.replace(/\/index\.html$/, '/')}"
  git commit -m "content(project): 收录《${meta.title}》"
  git push

push 之后 CI 会跑门禁并部署，构建完成才会出现在列表页。
`);
} else {
  // 月报或自包含的单文件项目：仍然是一个 HTML 文件
  if (fs.existsSync(targetPath) && !flags.has('force')) {
    if (workDir) fs.rmSync(workDir, { recursive: true, force: true });
    fail(`${target.repoPath} 已存在。确认要替换就加 --force，或换个 --slug。`);
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, html);
  if (workDir) fs.rmSync(workDir, { recursive: true, force: true });

  const bytes = Buffer.byteLength(html, 'utf8');
  const label = meta.kind === 'monthly' ? '社群月报' : '成员项目';
  console.log(`\n✓ 已收录：${label}《${meta.title}》`);
  console.log(`  文件    ${target.repoPath}`);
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
}
