/**
 * 成员分享数据源：收录成员自己做的 HTML 页面、工具与素材。
 * 每条只存元信息，HTML 文件放在 public/shares/ 下，href 指向它的地址；
 * 目前还没有正式录入，先留空数组，补充数据后页面会自动渲染列表。
 */
export interface Share {
  /** 分享标题 */
  title: string;
  /** 补充说明，可选：标题已经说清就不用写 */
  summary?: string;
  /** 分享人 */
  author?: string;
  /** 日期，写到月即可，例如 2026-12 */
  date?: string;
  /** 分享页地址：站内 HTML 的绝对路径，或站外链接 */
  href: string;
  /** 标签，例如「工具」「素材」「教程」 */
  tags?: string[];
}

export const shares: Share[] = [];
