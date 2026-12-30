/**
 * 成员分享数据源：收录成员自己做的 HTML 页面、工具与素材。
 *
 * 站点约定：`public/shares/` 下的每个 `.html` 就是一条分享，文件 `<head>` 里必须有
 * `<script type="application/json" id="aiexpclub-post">` 元数据，且 `kind` 为 `share`。
 * 这里在构建时扫目录、解析元数据生成列表；元数据不合格的文件会被跳过并打警告。
 *
 * 校验规则统一来自 `@/shared/content/meta`，与上传接口共用一份。
 */
import fs from 'node:fs';
import path from 'node:path';

import { validatePostDocument, type PostMeta } from '@/shared/content/meta';

export type { PostMeta };

export interface Share extends PostMeta {
  /** 分享页地址：站内 HTML 的绝对路径 */
  href: string;
}

function parseShare(file: string): Share | null {
  const source = fs.readFileSync(path.join(process.cwd(), 'public', 'shares', file), 'utf8');
  const result = validatePostDocument(source);

  if (!result.ok || result.value.kind !== 'share') {
    const detail = result.ok
      ? 'kind 不是 share'
      : result.issues.map((issue) => `${issue.field}：${issue.message}`).join('；');
    console.warn(`shares: ${file} 元数据不合格，已跳过（${detail}）`);
    return null;
  }

  return { ...result.value, href: `/shares/${file}` };
}

/** 读出全部分享，按发布日期倒序（没有日期的排最后）。目录不存在就返回空数组。 */
export function getShares(): Share[] {
  const dir = path.join(process.cwd(), 'public', 'shares');
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((file) => file.toLowerCase().endsWith('.html'))
    .map((file) => {
      try {
        return parseShare(file);
      } catch (error) {
        console.warn(`shares: 读取 ${file} 失败，已跳过（${String(error)}）`);
        return null;
      }
    })
    .filter((share): share is Share => share !== null)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}
