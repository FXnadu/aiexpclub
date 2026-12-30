/**
 * 首屏大字中 Exp 的五种释义，按展示顺序排列。
 * 前四个对应社区口号 Explore · Exposition · Experience · Experiment，
 * 第五个为 Expert。首页与关于页共用同一份数据，避免两处文案不同步。
 */
export const EXP_WORDS = [
  { suffix: 'lore', cn: '探索AI' },
  { suffix: 'osition', cn: '作品展示' },
  { suffix: 'erience', cn: '经验分享' },
  { suffix: 'eriment', cn: '灵感实验' },
  { suffix: 'ert', cn: '专家' },
] as const;
