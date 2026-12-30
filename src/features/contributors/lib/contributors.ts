/**
 * 贡献者名单。
 *
 * 页面只显示昵称与圆形头像，所以名单里也就这两样东西：
 * - `name` 必填，同时是头像缺省时圆圈里显示的那个字（中文取首字，英文取首字母）
 * - `avatar` 可选，指向 `public/` 下的方图，例如 `/avatars/yu.jpg`；不给就用首字圆圈
 *
 * 收录原则：只写本人同意公开的昵称与头像，不写真名、公司、微信号。
 */
export interface Contributor {
  /** 昵称 */
  name: string;
  /** 头像地址，可选；留空时用昵称首字的圆圈占位 */
  avatar?: string;
}

/** 名单数据源。新增/改动只动这里。 */
export const CONTRIBUTORS: readonly Contributor[] = [
  { name: 'yu' },
  { name: '老陈' },
  { name: '阿岚' },
];

/** 名单为空时页面显示单行占位，所以这里不抛错 */
export function getContributors(): readonly Contributor[] {
  return CONTRIBUTORS;
}

/** 头像缺省时圆圈里的那个字：中文取首字，英文取首字母并大写 */
export function monogram(name: string): string {
  const first = Array.from(name.trim())[0] ?? '';
  return /^[a-z]$/i.test(first) ? first.toUpperCase() : first;
}
