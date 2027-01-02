/**
 * 推荐项目说明页文案。
 *
 * 这一页是纯静态的：不提交、不上传、不发请求，只说清「这儿收什么、怎么交过来」。
 * 文件要求与三步流程都写在 Skill 里（`/skills/aiexpclubskills/SKILL.md`），由 AI 读，
 * 页面不再复述，避免两处口径各自漂移。
 */
export const SUBMIT_COPY = {
  label: 'MEMBER PROJECT',
  title: '推荐你的项目',
  lead: '成员项目是站上的一个介绍页：讲清你做的东西是什么、给谁用、怎么开始，入口链接到项目真正所在的地方。页面连同它自己的图片素材一起挂上去，项目代码和数据仍留在你自己那边。',

  promptLabel:
    '请复制下面提示词，让你的 AI 帮你把项目挂到站上；还没写介绍页还是已经写好 HTML，它会按技能说明来问你',
  promptPrefix: '读',
  promptTail: '，然后按里面的要求帮我把「成员项目」挂到站上。',
  copyLabel: '复制提示词',
  copiedLabel: '已复制',

  mailLead: '准备好页面文件夹（HTML + 素材）压成一个 zip，发到',
  mailTail: '，主题前缀用「成员项目」。',
  sendLabel: '写邮件',
} as const;
