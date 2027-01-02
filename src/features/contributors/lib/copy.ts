/**
 * 作者墙页文案：名单数据在 `lib/contributors.ts`（从已发布内容汇总）
 * 与 `data/maintainers.json`（维护组身份，手写），这里只放标题与说明。
 */
export const CONTRIBUTORS_COPY = {
  label: 'Authors',
  title: '作者墙',
  /** 维护组一组：只在名单里有人的时候才出现 */
  maintainerTitle: '维护组',
  maintainerNote: '一起维护站点、写月报、做工具实测的人，名单由我们自己记账。',
  /** 有维护组时才给「项目投稿作者」这一组加标题，平时不显示 */
  publishedTitle: '项目投稿作者',
  empty: '名单正在整理。',
  joinNoteLead: '发布过社群月报或成员项目的作者都会出现在这里，署名与内容上一致。想上墙？',
  submitLabel: '投一篇',
  joinNoteTail: '就行；想退出维护组，看',
  leaveLabel: '退出说明',

  profileBack: '作者墙',
  profileProjectsTitle: '投稿项目',
  profileEmpty: '这位作者还没有投稿项目。',
} as const;
