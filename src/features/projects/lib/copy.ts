/**
 * 成员项目页文案：标题、说明与空态都收在这里，改字不用动模板。
 * 条目本身来自 `public/projects/<slug>/index.html` 的元数据（见 `lib/projects.ts`）。
 */
export const PROJECTS_COPY = {
  title: '成员项目',
  intro:
    '成员用 AI 做的东西都可以收录：网站、软件、游戏、小工具，什么形态都行，做到哪一步也不挑。收录是一个 HTML 介绍页的事——讲清它是什么、给谁用、怎么开始。',
  emptyLead: '项目记录还在整理，新项目会陆续出现在这里。想先把自己的项目放上来，',
  emptyDesktop: '点页头的「推荐项目」。',
  emptyMobile: '点底部中间的「推荐」。',
  submitLabel: '推荐项目',
} as const;
