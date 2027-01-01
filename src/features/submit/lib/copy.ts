/**
 * 投稿页文案：表单标签与提示。交互逻辑仍在组件里，这里只放文字。
 */
export const SUBMIT_COPY = {
  label: 'Submit',
  desc: '不用注册、不用等激活邮件。填邮箱、选文件、提交，一步到位；没加入过的邮箱会一起进入申请流程，管理员审核投稿时顺便通过账号。',
  identityPending: '正在确认登录状态…',
  emailLabel: '用邮箱投稿',
  emailHint: '填你常用的邮箱。加入过的直接投；没加入过的会先记一条申请，和这份投稿一起审核。',
  fileShare: '单个 HTML，所有 CSS / JS 内联，图片用 base64，上限 5MB。',
  fileProjectLead:
    '单个 HTML，或者一个 zip 压缩包（可带图片、CSS 等素材），上限 20MB。压缩包里的入口文件要放在根目录，文件名',
  fileSpecLead: '。元数据写法见',
  specLabel: '投稿规范',
  note: '月报由管理员发布，不开放成员投稿。其他问题联系：',
} as const;
