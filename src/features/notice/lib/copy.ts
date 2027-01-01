/**
 * 公告页文案：标题与空态收在这里，改字不用动模板。
 * 公告条目本身来自 `data/notices.json`（见 `lib/notices.ts`）。
 */
export const NOTICE_COPY = {
  title: '公告',
  empty: '暂时没有公告。新的通知会发在这里。',
  /** 置顶条目标题后缀，渲染成「标题（置顶）」 */
  pinnedLabel: '置顶',
} as const;
