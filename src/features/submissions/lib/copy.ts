/**
 * 我的投稿页文案：清单本身来自 `/api/submissions`，这里只放标题与提示。
 */
export const SUBMISSIONS_COPY = {
  label: 'Mine',
  title: '我的投稿',
  desc: '状态灯：待审 → 已发布，或者被驳回并写明原因。这里的每一份都在审核队列里排队，不用重复提交。',
  whoPending: '正在确认身份…',
  againLabel: '再交一份',
  reloadLabel: '刷新',
  guestHint: '没看到登录状态。去投稿页填邮箱就能投稿，或者在投稿页粘一次投稿密钥。',
  gotoLabel: '去投稿页',
  empty: '还没有投稿。交第一个 HTML 试试。',
} as const;
