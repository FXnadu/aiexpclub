/**
 * 移动端 App 导航配置。
 * 底部 Tab 只放真实存在且最高频的目的地；其余页面收进「更多」抽屉。
 * 新增页面时优先在此补充入口，桌面端主导航仍由 site.ts 管理。
 */
export type MobileIconName =
  | 'home'
  | 'projects'
  | 'skills'
  | 'plus'
  | 'more'
  | 'bell'
  | 'info'
  | 'user-plus'
  | 'message'
  | 'logout'
  | 'back'
  | 'close'
  | 'download'
  | 'chevron-right';

export type MobileTabId = 'home' | 'projects' | 'submit' | 'skills' | 'more';

export interface MobileTab {
  id: MobileTabId;
  label: string;
  icon: MobileIconName;
  /** 有 href 渲染为页面链接；没有 href 的 Tab 用于打开「更多」抽屉 */
  href?: string;
  primary?: boolean;
}

export const MOBILE_TABS: readonly MobileTab[] = [
  { id: 'home', label: '首页', href: '/', icon: 'home' },
  { id: 'projects', label: '项目', href: '/projects/', icon: 'projects' },
  { id: 'submit', label: '提交', href: '/submit/', icon: 'plus', primary: true },
  { id: 'skills', label: 'Skills', href: '/skills/', icon: 'skills' },
  { id: 'more', label: '更多', icon: 'more' },
];

export interface MobileMoreItem {
  label: string;
  href: string;
  icon: MobileIconName;
  description: string;
}

export interface MobileMoreGroup {
  title: string;
  items: readonly MobileMoreItem[];
}

export const MOBILE_MORE_GROUPS = [
  {
    title: '俱乐部',
    items: [
      {
        label: '公告',
        href: '/notice/',
        icon: 'bell',
        description: '加入审核、共学安排与成员更新',
      },
      {
        label: '关于 AIExpClub',
        href: '/about/',
        icon: 'info',
        description: '了解我们是谁、在做什么',
      },
      {
        label: '成员分享',
        href: '/shares/',
        icon: 'projects',
        description: '成员做的 HTML 页面、工具与素材',
      },
      {
        label: '加入俱乐部',
        href: '/join/',
        icon: 'user-plus',
        description: 'QQ 群、微信群与管理员个微',
      },
      {
        label: '加入维护组',
        href: '/contribute/',
        icon: 'skills',
        description: '成为贡献者，一起维护站点',
      },
    ],
  },
  {
    title: '支持',
    items: [
      {
        label: '问题反馈',
        href: '/feedback/',
        icon: 'message',
        description: '遇到问题或想提建议，告诉我们',
      },
    ],
  },
] as const satisfies readonly MobileMoreGroup[];
