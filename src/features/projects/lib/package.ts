/**
 * 「成员项目」在仓库里的落地形态：`public/projects/<slug>/` 是一个文件夹，
 * 入口固定是 `index.html`，素材（图片、字体、CSS、JS）跟着放在同一个目录树里。
 *
 * 这里只做两件 Node 侧才做得了的事：
 * 1. 核对页面引用的相对素材是不是真的在文件夹里——少一张图就是线上的死图，
 *    收稿时直接退回，构建期只打警告（别让老内容把构建搞挂）；
 * 2. 统计整个文件夹的文件数与体积，跟 `META_LIMITS` 里同一组上限比。
 *
 * 规则（什么算合法引用）来自 `shared/content/meta`，这里不另立一套。
 */
import fs from 'node:fs';
import path from 'node:path';

import { META_LIMITS, classifyRef, collectAssetRefs, type PostMeta } from '@/shared/content/meta';

/** 一个项目文件夹的体检结果。 */
export interface PackageReport {
  /** 页面引用了但文件夹里找不到的相对素材（含头像） */
  missing: string[];
  /** 除了 index.html 之外的 HTML 文件：静态托管不保证它们也带沙箱头，一律不收 */
  extraHtml: string[];
  /** 文件数（含 index.html） */
  files: number;
  /** 总字节数 */
  bytes: number;
}

/** 递归列出文件夹里的文件（跳过 `.DS_Store`、`.git` 之类的点开头项）。 */
function walkFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

/** 把页面里的相对引用解析成文件夹内的绝对路径；解析不了的（编码坏了）当缺失处理。 */
function resolveInFolder(dir: string, ref: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(ref);
  } catch {
    return null;
  }
  const full = path.resolve(dir, decoded);
  const rel = path.relative(dir, full);
  // `../` 已经在 classifyRef 里拦过，这里是第二道闸：解析结果必须还在文件夹里
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

/** 体检一个项目文件夹：素材是否齐全、有没有多余 HTML、体积与文件数。 */
export function inspectProjectFolder(dir: string, html: string, meta: PostMeta): PackageReport {
  const files = walkFiles(dir);
  let bytes = 0;
  for (const file of files) bytes += fs.statSync(file).size;

  const referenced = collectAssetRefs(html);
  if (meta.avatar && classifyRef(meta.avatar) === 'local') {
    referenced.push(meta.avatar.split(/[?#]/)[0]);
  }

  const missing = [...new Set(referenced)].filter((ref) => {
    const full = resolveInFolder(dir, ref);
    return !full || !fs.existsSync(full) || !fs.statSync(full).isFile();
  });

  const extraHtml = files
    .filter((file) => file.toLowerCase().endsWith('.html'))
    .filter((file) => path.basename(file).toLowerCase() !== 'index.html')
    .map((file) => path.relative(dir, file).split(path.sep).join('/'));

  return { missing, extraHtml, files: files.length, bytes };
}

/** 体积、文件数是否在上限内；超了就把哪一条超了说清楚。 */
export function packageLimitIssues(report: PackageReport): string[] {
  const issues: string[] = [];
  if (report.files > META_LIMITS.maxPackageFiles) {
    issues.push(`文件夹里有 ${report.files} 个文件，超过 ${META_LIMITS.maxPackageFiles} 个上限`);
  }
  if (report.bytes > META_LIMITS.maxPackageBytes) {
    issues.push(
      `文件夹共 ${(report.bytes / 1024 / 1024).toFixed(1)}MB，超过 ${(
        META_LIMITS.maxPackageBytes /
        1024 /
        1024
      ).toFixed(0)}MB 上限，先压一压图片`,
    );
  }
  return issues;
}
