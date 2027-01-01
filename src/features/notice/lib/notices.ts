/**
 * 公告数据：正文全部放在 `data/notices.json`，新增一期只改 JSON，不用动模板。
 *
 * 字段约定：
 * - `date`：ISO 日期（`2026-12-30`），既作 `<time datetime>` 也作排序依据；
 * - `title`：公告标题，纯文本；
 * - `blocks`：正文块，结构见 `@/shared/content/blocks`（`p` 段落 / `ul` 列表）。
 *
 * 写坏的数据会让构建直接报错并指到文件，不留一张空白公告页。
 */
import { assertContentBlocks, type ContentBlock } from '@/shared/content/blocks';
import raw from '../data/notices.json';

export interface Notice {
  date: string;
  title: string;
  blocks: ContentBlock[];
}

const source = 'src/features/notice/data/notices.json';
const notices = raw as unknown as Notice[];

const broken = notices.filter(
  (notice) => !/^\d{4}-\d{2}-\d{2}$/.test(notice.date ?? '') || !notice.title?.trim(),
);

if (broken.length > 0) {
  throw new Error(`${source}: ${broken.length} 条公告缺少合法的 date 或 title`);
}

notices.forEach((notice) => assertContentBlocks(notice.blocks, `${source} 的 ${notice.date}`));

/**
 * 全部公告，按日期倒序（最新在前）。
 * 排序放在这里而不是靠 JSON 手写顺序，插在哪一条都能落到正确位置。
 */
export function getNotices(): readonly Notice[] {
  return [...notices].sort((a, b) => b.date.localeCompare(a.date));
}

/** 公告条数：首页索引的「N 条」用它算，不再手写 */
export function getNoticeCount(): number {
  return notices.length;
}
