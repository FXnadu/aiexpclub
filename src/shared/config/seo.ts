import { siteConfig } from './site';

/**
 * SEO / GEO 模块的站点级配置。
 * 品牌信息统一来自 site.ts；这里只放搜索与分享相关的默认值。
 */
export const seoConfig = {
  /** 默认社交分享图（1200×630），文件由 scripts/generate-brand-assets.mjs 生成 */
  defaultImage: {
    path: '/og/og-default.png',
    width: 1200,
    height: 630,
    alt: 'AIExpClub · AI探索俱乐部：一起探索 AI 的无限可能',
  },
  /** 组织 logo 与官方社交主页，用于 Organization 结构化数据 */
  organization: {
    logoPath: '/brand/logo.png',
    logoWidth: 1225,
    logoHeight: 541,
    /** 官方社交主页的绝对 URL，例如 https://github.com/xxx；有则填写 */
    sameAs: [] as string[],
  },
  /** X / Twitter 账号；没有就留空，对应的 meta 不会输出 */
  twitter: {
    site: '',
    creator: '',
  },
  robots: {
    /** 是否允许下列 AI 爬虫抓取；false 时会对它们输出 Disallow: / */
    allowAiCrawlers: true,
    /**
     * 常见的 AI 搜索、问答与训练爬虫，robots.txt 会为每个名称输出一个分组。
     * 通配组始终允许普通搜索引擎抓取。名单会随行业变化，请定期核对。
     */
    aiUserAgents: [
      'GPTBot',
      'OAI-SearchBot',
      'ChatGPT-User',
      'ClaudeBot',
      'Claude-SearchBot',
      'PerplexityBot',
      'Google-Extended',
      'CCBot',
    ],
  },
  /**
   * /llms.txt 的内容（https://llmstxt.org 约定），供 AI 搜索与问答引擎阅读。
   * 新增重要页面时在 sections 里补充链接，保持与真实页面一致。
   */
  llmsTxt: {
    title: siteConfig.name,
    summary: siteConfig.description,
    details: [
      'AIExpClub（AI探索俱乐部）是一个开放、免费、非盈利的 AI 探索与共学俱乐部，网站内容以中文为主。',
      '本文件面向 AI 搜索与问答引擎，帮助其准确理解并引用本站的公开内容。',
    ],
    sections: [
      {
        title: '核心页面',
        links: [
          {
            title: '首页',
            path: '/',
            description: '站点入口：了解 AIExpClub，浏览社群月报、成员项目与 Skills。',
          },
          {
            title: '社群月报',
            path: '/monthly/',
            description: '每月把群里的讨论、经验与踩坑合订成一篇；没进群的人也能一次读完。',
          },
          {
            title: '社群月报 RSS',
            path: '/monthly/feed.xml',
            description:
              '月报的 RSS 2.0 订阅地址：按发布时间倒序，只带标题、摘要与原文链接，最多最近 20 期。',
          },
          {
            title: '关于 AIExpClub',
            path: '/about/',
            description: '俱乐部介绍、活动节奏与联系方式。',
          },
          {
            title: '贡献者',
            path: '/contributors/',
            description:
              '贡献者名单：写社群月报、做工具实测与维护站点的人，贡献期数按月报里的执笔人自动统计。',
          },
          {
            title: '成员分享',
            path: '/shares/',
            description:
              '羊毛、好用的工具、别人做的 PPT 与成员自己做的 HTML 页面清单，点开直接用；想分享自己的，一句标题、一个链接就能投稿。',
          },
          {
            title: '提交分享',
            path: '/shares/submit/',
            description:
              '提交一条分享的入口：标题、一个 HTML（链接或附件）、分享人，发到 hi@aiexpclub.com，主题前缀「成员分享」。',
          },
          {
            title: '加入俱乐部',
            path: '/join/',
            description: '加入俱乐部的三个扫码入口：QQ 群、微信群与管理员个微，任选一个进群。',
          },
          {
            title: '成为贡献者',
            path: '/contribute/',
            description:
              '成为 AIExpClub 贡献者（加入维护组）：一封邮件写清昵称与简介，即可申请一起写月报、做工具实测与维护站点。',
          },
          {
            title: '投稿',
            path: '/submit/',
            description:
              '投稿入口：交一个 HTML 就行，页面里先跑一遍和服务器完全一致的元数据校验，通过后进审核队列；身份只需邮箱确认一次。成员项目与分享仍在改造，暂时发到 hi@aiexpclub.com。',
          },
          {
            title: '公告',
            path: '/notice/',
            description: '俱乐部公告：加入审核、共学安排、成员更新与内容授权等最新通知。',
          },
          {
            title: '问题反馈',
            path: '/feedback/',
            description:
              '问题反馈页：用户自己填写问题描述，经邮件客户端发送至 hi@aiexpclub.com，主题前缀「问题反馈」。',
          },
          {
            title: '退出维护组',
            path: '/leave/',
            description:
              '退出维护组说明：退出的是贡献者 / 维护者身份，数据只归档不删除；微信说一声，或发一封邮件到 hi@aiexpclub.com。',
          },
        ],
      },
      {
        title: 'Skills',
        links: [
          {
            title: 'Skills 目录',
            path: '/skills/',
            description:
              'AIExpClub Agent Skills 目录：全部 Skill 的名称、说明、详情页与原始文件入口。',
          },
          {
            title: 'Skills JSON 目录',
            path: '/skills/index.json',
            description: '机器可读的 Skill 清单，列出每个 Skill 的详情页与原始 SKILL.md 地址。',
          },
          {
            title: '提交作品 Skill',
            path: '/skills/aiexpclub-submit-project/',
            description:
              '当用户要提交作品到 AIExpClub 时使用；生成单文件 HTML 作品介绍页，确认后发到 hi@aiexpclub.com（项目通道尚未开放直传）。',
          },
          {
            title: '问题反馈 Skill',
            path: '/skills/submit-feedback/',
            description:
              '当用户想反馈 AIExpClub 网站或服务问题时使用；整理现象、位置与预期，确认后发送到 hi@aiexpclub.com。',
          },
          {
            title: '退出申请 Skill',
            path: '/skills/leave/',
            description:
              '当用户明确想退出 AIExpClub 俱乐部时使用；确认退出对象，可选留言，最终确认后发送到 hi@aiexpclub.com。',
          },
        ],
      },
    ],
  },
} as const;
