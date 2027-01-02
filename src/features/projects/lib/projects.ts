/**
 * 成员项目数据源。
 *
 * 站点约定：`public/projects/<slug>/` 下每个目录是一个项目，入口必须是 `index.html`，
 * 文件 `<head>` 里有 `<script type="application/json" id="aiexpclub-post">` 元数据且
 * `kind` 为 `project`。项目页连同它自己的素材（图片、字体、CSS）一起放在这个目录里，
 * 用相对路径互相引用——所以收稿收的是一个 zip，解开来就是一个能直接放进来的文件夹；
 * 入口链接指向项目本体，站点不托管项目代码与数据。
 *
 * 这里在构建时扫目录、解析元数据生成列表；元数据不合格的目录会被跳过并打警告。
 */
import fs from 'node:fs';
import path from 'node:path';

import { validatePostDocument, type PostMeta } from '@/shared/content/meta';

import { inspectProjectFolder, packageLimitIssues } from './package';

export type { PostMeta };

export interface Project extends PostMeta {
  /** 项目页地址 */
  href: string;
}

function parseProject(slug: string): Project | null {
  const dir = path.join(process.cwd(), 'public', 'projects', slug);
  const entry = path.join(dir, 'index.html');
  if (!fs.existsSync(entry) || !fs.statSync(entry).isFile()) return null;

  // 目录名就是 URL：中文或带空格的目录名能用，但地址会被转义成一串 %XX，难分享
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    console.warn(
      `projects: 目录名「${slug}」不是规范 slug（小写字母、数字、连字符），地址会是 /projects/${slug}/，建议改成英文名`,
    );
  }

  const source = fs.readFileSync(entry, 'utf8');
  // 项目是一个文件夹：HTML + 素材同在 `public/projects/<slug>/`，相对路径合法
  const result = validatePostDocument(source);

  if (!result.ok || result.value.kind !== 'project') {
    const detail = result.ok
      ? 'kind 不是 project'
      : result.issues.map((issue) => `${issue.field}：${issue.message}`).join('；');
    console.warn(`projects: ${slug} 元数据不合格，已跳过（${detail}）`);
    return null;
  }

  // 素材齐全、体积、多余 HTML 只警告不拦：收稿那一步才是硬闸，
  // 构建期不该因为一份老稿子把整站搞挂。
  try {
    const report = inspectProjectFolder(dir, source, result.value);
    if (report.missing.length > 0) {
      console.warn(
        `projects: ${slug} 引用了没跟过来的素材，线上会是死图（${report.missing.join('、')}）`,
      );
    }
    if (report.extraHtml.length > 0) {
      console.warn(
        `projects: ${slug} 除 index.html 还有 HTML 文件，静态托管不保证它们带沙箱头（${report.extraHtml.join('、')}）`,
      );
    }
    for (const issue of packageLimitIssues(report)) console.warn(`projects: ${slug} ${issue}`);
  } catch (error) {
    console.warn(`projects: ${slug} 素材体检失败（${String(error)}）`);
  }

  return { ...result.value, slug, href: `/projects/${slug}/` };
}

/** 读出全部项目。目录不存在就返回空数组。 */
export function getProjects(): Project[] {
  const dir = path.join(process.cwd(), 'public', 'projects');
  if (!fs.existsSync(dir)) return [];

  return (
    fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        try {
          return parseProject(entry.name);
        } catch (error) {
          console.warn(`projects: 读取 ${entry.name} 失败，已跳过（${String(error)}）`);
          return null;
        }
      })
      .filter((project): project is Project => project !== null)
      // 项目元数据一般没有 date：有 date 的先按日期倒序，其余按目录名排，
      // 这样列表顺序不会随文件系统的 readdir 顺序变化而跳动。
      .sort(
        (a, b) =>
          (b.date ?? '').localeCompare(a.date ?? '') || (a.slug ?? '').localeCompare(b.slug ?? ''),
      )
  );
}
