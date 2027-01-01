/**
 * 公告数据：正文全部放在 `data/notices.json`，新增一期只改 JSON，不用动模板。
 *
 * 字段约定：
 * - `date`：ISO 日期（`2026-12-30`），既作 `<time datetime>` 也作排序依据；
 * - `title`：公告标题，纯文本；
 * - `pinned`：可选，写 `true` 就置顶（多条置顶时仍按日期倒序），列表里带一个图钉标识；
 * - `tone`：可选，`alert` 时标题用警示色（只给「社群红线」这类公告用，其余不写）；
 * - `blocks`：正文块，结构见 `@/shared/content/blocks`（`p` 段落 / `ul` 无序列表 / `ol` 有序列表）。
 *
 * 写坏的数据会让构建直接报错并指到文件，不留一张空白公告页。
 */
import { assertContentBlocks, type ContentBlock } from '@/shared/content/blocks';
import raw from '../data/notices.json';

export interface Notice {
  date: string;
  title: string;
  /** 置顶：置顶的条目排在所有常规公告之前，列表里带图钉标识 */
  pinned?: boolean;
  /** 标题语气：不写就是常态墨色，`alert` 用警示色标出「红线」类公告 */
  tone?: 'alert';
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
 * 全部公告：置顶的在前，其余按日期倒序（最新在前）。
 * 排序放在这里而不是靠 JSON 手写顺序，插在哪一条都能落到正确位置。
 */
export function getNotices(): readonly Notice[] {
  return [...notices].sort((a, b) => {
    const pinnedDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    return pinnedDiff !== 0 ? pinnedDiff : b.date.localeCompare(a.date);
  });
}

/** 公告条数：首页索引的「N 条」用它算，不再手写 */
export function getNoticeCount(): number {
  return notices.length;
}
