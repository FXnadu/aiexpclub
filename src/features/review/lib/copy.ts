/**
 * 审核台文案：界面标签与说明。审核数据来自 `/api/admin/*`。
 */
export const REVIEW_COPY = {
  label: 'Review',
  title: '审核台',
  desc: '只看两件事：渲染出来对不对，元数据与正文是否一致。发布走一次 commit，CI 过了才上线。',
  outboxHint:
    '没有配邮箱服务商时，这里就是「发信」：复制正文里的链接，用微信或其他方式发给本人即可。',
} as const;
