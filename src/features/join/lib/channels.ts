/**
 * 加入俱乐部的入口：QQ 群、微信群、管理员个微，以及小红书官方账号。
 * 二维码来自成员提供的群图，已裁成方形放在 public/group/ 下；
 * 新增入口时把图片地址填进 CHANNELS，留空则渲染占位画框。
 */
export interface Channel {
  /** 编号，与栏目入口的写法保持一致 */
  number: string;
  label: string;
  /** 二维码上方的说明文字，写在可复制片段之前 */
  note: string;
  /** 点一下就能复制到剪贴板的文字，例如群号、加好友备注 */
  copy?: string;
  /** 复制按钮的无障碍说明，例如「复制群号」 */
  copyHint?: string;
  /** 可复制片段之后的补充说明 */
  after?: string;
  /** 二维码图片地址（public/group/qr-*.jpg）；留空时渲染占位画框。 */
  src?: string;
  /** 图片的替代文字，写清扫出来是什么 */
  alt?: string;
  /** 锚点名：站内别处要直接指到这一格时用（例如页脚的「小红书」） */
  anchor?: string;
}

export const CHANNELS: readonly Channel[] = [
  {
    number: '01',
    label: 'QQ 群',
    note: '群号',
    copy: '484088882',
    copyHint: '复制群号',
    after: '，扫码进群聊',
    src: '/group/qr-qq-group.jpg',
    alt: 'AI 探索俱乐部 QQ 群二维码，群号 484088882',
  },
  {
    number: '02',
    label: '微信群',
    note: '群二维码 7 天内有效，过期加管理员个微',
    src: '/group/qr-wechat-group.jpg',
    alt: 'AI 探索俱乐部微信群二维码',
  },
  {
    number: '03',
    label: '管理员个微',
    note: '备注',
    copy: 'AIExpClub',
    copyHint: '复制备注',
    after: '，拉你进群',
    src: '/group/qr-wechat-personal.jpg',
    alt: '俱乐部管理员个人微信二维码',
  },
  {
    number: '04',
    label: '小红书',
    note: '扫码关注官方账号',
    src: '/group/qr-xiaohongshu.jpg',
    alt: 'AI 探索俱乐部小红书官方账号二维码',
    anchor: 'xiaohongshu',
  },
];
