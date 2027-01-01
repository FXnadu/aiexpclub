/**
 * 社群月报的期目清单。
 *
 * 站点约定：`public/monthly/` 下的每个 `.html` 就是一期，文件 `<head>` 里必须有一块
 * `<script type="application/json" id="aiexpclub-post">` 元数据，且 `kind` 为 `monthly`
 * （规范见 `src/features/skills/packages/aiexpclubskills/SKILL.md`；月报由管理员发布，不开放成员投稿）。
 * 这里在渲染时扫这个目录、解析元数据，拼成 `/monthly/` 的列表；
 * 缺字段或 JSON 写坏的文件会被跳过并打一条警告，不会让整站构建失败。
 *
 * 校验规则不写在这里：统一来自 `@/shared/content/meta`，与收稿命令共用一份，
 * 避免「文档一套、构建一套、接口一套」三处漂移。
 */
import fs from 'node:fs';
import path from 'node:path';

import { validatePostDocument, type PostKind, type PostMeta } from '@/shared/content/meta';

export type { PostKind };

export interface MonthlyIssue extends PostMeta {
  /** 期号，例如 001；与 PostMeta.issue 相同，保留旧字段名避免调用方改动 */
  id: string;
  /** 页面地址，例如 /monthly/monthly-001.html */
  href: string;
}

/** 解析单个 HTML 文件；不合格时返回 null 并打一条警告。 */
function parseIssue(file: string): MonthlyIssue | null {
  const source = fs.readFileSync(path.join(process.cwd(), 'public', 'monthly', file), 'utf8');
  // 构建期用宽松模式：不查外链与体积（收稿时已严格查过），只认元数据；
  // 月报的 <h1> 与 title 不一致仍会在这一步被跳过（规则见 meta.ts）
  const result = validatePostDocument(source);

  if (!result.ok || result.value.kind !== 'monthly') {
    const detail = result.ok
      ? 'kind 不是 monthly'
      : result.issues.map((issue) => `${issue.field}：${issue.message}`).join('；');
    console.warn(`monthly: ${file} 元数据不合格，已跳过（${detail}）`);
    return null;
  }

  return {
    ...result.value,
    id: result.value.issue ?? '000',
    href: `/monthly/${file}`,
  };
}

/**
 * 读出全部期目，按发布日期倒序；目录不存在就返回空数组。
 * 只在构建/服务端渲染时调用，不要放进浏览器端脚本。
 */
export function getMonthlyIssues(): MonthlyIssue[] {
  const dir = path.join(process.cwd(), 'public', 'monthly');
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((file) => file.toLowerCase().endsWith('.html'))
    .map((file) => {
      try {
        return parseIssue(file);
      } catch (error) {
        console.warn(`monthly: 读取 ${file} 失败，已跳过（${String(error)}）`);
        return null;
      }
    })
    .filter((issue): issue is MonthlyIssue => issue !== null)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.id.localeCompare(a.id));
}
