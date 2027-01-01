/**
 * 成员项目页文案：标题、说明与空态都收在这里，改字不用动模板。
 * 条目本身来自 `public/projects/<slug>/index.html` 的元数据（见 `lib/projects.ts`）。
 */
export const PROJECTS_COPY = {
  title: '成员项目',
  intro: '成员自己发起的小项目：进度、记录和产出都公开，欢迎围观或加入。',
  emptyLead: '项目记录还在整理，新项目会陆续出现在这里。想先把自己的项目放上来，',
  emptyDesktop: '点右下角的「提交项目」。',
  emptyMobile: '点底部中间的「提交」。',
} as const;
