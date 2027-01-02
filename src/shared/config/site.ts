/**
 * 站点级配置：全站唯一的品牌、站点地址、联系方式、SEO 与导航数据源。
 * 只放全局、低频变更的内容；某个功能自己的配置放在对应 feature 内。
 */
export interface NavItem {
  label: string;
  href: string;
}

export const siteConfig = {
  /** 英文品牌名（用于标题后缀、结构化数据、版权） */
  name: 'AIExpClub',
  /** 中文品牌名 */
  nameZh: 'AI探索俱乐部',
  /** 品牌短名（用于 Web App Manifest 等空间有限的位置） */
  shortName: 'AIExpClub',
  /** 同一品牌的其他写法，帮助搜索引擎与 AI 建立实体关联 */
  alternateName: ['AI探索俱乐部', 'AI Exp Club', 'AI 探索俱乐部'],
  /**
   * 生产环境站点地址（协议 + 主机名，不带结尾斜杠）。
   * canonical、sitemap、Open Graph、JSON-LD 与分享链接都以它为唯一来源。
   */
  url: 'https://www.aiexpclub.com',
  /** 首页默认 <title>；未传 title 的页面也使用它 */
  defaultTitle: 'AIExpClub · AI探索俱乐部',
  /** 全站默认描述（用于 meta description、分享卡片、结构化数据） */
  description:
    'AIExpClub（www.aiexpclub.com）是一个开放、免费、非盈利的 AI 探索俱乐部：每月把群里有价值的讨论与经验整理成社群月报，公开成员项目，探索 AI、动手实验、分享经验。',
  /** 页面语言，同时用于 <html lang>、og:locale 与 JSON-LD 的 inLanguage */
  locale: 'zh-CN',
  /**
   * 全站唯一收件地址：所有来信都进这一个邮箱，靠主题前缀分流。
   * 成员项目的介绍页也走这里——附件是一个文件夹（index.html + 素材）压成的 zip，
   * 管理员本地跑 `npm run accept` 收进仓库，站上不再有账号、投稿接口和审核后台。
   * 新增业务线时加一个 subjectPrefix，不要再加新地址——
   * 多地址意味着多个 MX 规则、多套模板，且发信人无法从地址判断归属。
   */
  contactEmail: 'agent@aiexpclub.com',
  /** 统一收件箱的主题前缀，页面 mailto 与邮件模板共用，便于在同一邮箱里筛选 */
  subjectPrefix: {
    join: '加入申请',
    feedback: '建议与反馈',
    leave: '退出申请',
    project: '成员项目',
    monthly: '社群月报',
  },
  /**
   * 俱乐部成立日期（ISO 日期）。页脚版权的起始年份与 Organization 结构化数据的
   * foundingDate 都由它算出来，别再另外手写年份——两处各写一份迟早对不上。
   */
  foundedOn: '2026-12-27',
  /**
   * 站外入口。站点不为这些内容自建页面：
   * - ima 知识库托管在腾讯 ima；成员分享（羊毛、工具、别人的 PPT）也已并进去，不再单独成栏。
   *   留空时首页仍保留「ima 知识库」这一行，但渲染成不可点击的「链接待补」。
   */
  external: {
    imaKnowledge:
      'https://ima.qq.com/wiki/?shareId=6ad10ff9588a0e2fa2d58cbbe7486fc3bb40c1b1b4c1dac0cc933c68fd9058bf',
    /** 模型年鉴：独立站点，仍在完善；只在首屏索引里作为站外入口出现 */
    modelYearbook: 'https://www.modellog.cn/',
  },
  nav: [
    { label: '成员项目', href: '/projects/' },
    { label: '社群月报', href: '/monthly/' },
  ] satisfies NavItem[],
  /**
   * 站头 tab：只放最高频的入口，允许与 nav 不一致。
   * 月报目前还没有内容，先不占 tab（首页首屏按钮与栏目介绍仍能进）；
   * 公告放在第一位。页脚栏目与首页栏目介绍继续用 nav。
   * Skills 不再暴露入口：页面还在（`/skills/` 与 `/skills/<name>/SKILL.md`），只能凭链接直接访问。
   */
  headerNav: [
    { label: '公告', href: '/notice/' },
    { label: '成员项目', href: '/projects/' },
  ] satisfies NavItem[],
} as const;

/** 成立年份，由 `foundedOn` 推出：页脚版权的起始年份用它。 */
export function getFoundedYear(): number {
  return Number(siteConfig.foundedOn.slice(0, 4));
}
