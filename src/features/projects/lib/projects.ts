/**
 * 成员项目数据源。
 *
 * 站点约定：`public/projects/<slug>/` 下每个目录是一个项目，入口必须是 `index.html`，
 * 文件 `<head>` 里有 `<script type="application/json" id="aiexpclub-post">` 元数据且
 * `kind` 为 `project`。项目页是一份自包含的介绍页（CSS/JS/图片都内联），入口链接指向项目本体，
 * 由管理员用 `npm run accept` 收进仓库，站点不托管项目代码与数据。
 *
 * 这里在构建时扫目录、解析元数据生成列表；元数据不合格的目录会被跳过并打警告。
 */
import fs from 'node:fs';
import path from 'node:path';

import { validatePostDocument, type PostMeta } from '@/shared/content/meta';

export type { PostMeta };

export interface Project extends PostMeta {
  /** 项目页地址 */
  href: string;
}

function parseProject(slug: string): Project | null {
  const entry = path.join(process.cwd(), 'public', 'projects', slug, 'index.html');
  if (!fs.existsSync(entry)) return null;

  const source = fs.readFileSync(entry, 'utf8');
  const result = validatePostDocument(source);

  if (!result.ok || result.value.kind !== 'project') {
    const detail = result.ok
      ? 'kind 不是 project'
      : result.issues.map((issue) => `${issue.field}：${issue.message}`).join('；');
    console.warn(`projects: ${slug} 元数据不合格，已跳过（${detail}）`);
    return null;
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
