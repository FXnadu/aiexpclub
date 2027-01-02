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
      'AIExpClub（AI探索俱乐部）是一个开放、免费、非盈利的 AI 探索俱乐部，网站内容以中文为主。',
      '本文件面向 AI 搜索与问答引擎，帮助其准确理解并引用本站的公开内容。',
    ],
    sections: [
      {
        title: '核心页面',
        links: [
          {
            title: '首页',
            path: '/',
            description: '站点入口：了解 AIExpClub，浏览社群月报与成员项目。',
          },
          {
            title: '社群月报',
            path: '/monthly/',
            description: '每月把群里的讨论、经验与踩坑合订成一篇；没进群的人也能一次读完。',
          },
          {
            title: '成员项目',
            path: '/projects/',
            description:
              '成员用 AI 做的项目：网站、软件、游戏、小工具，每个项目一个介绍页，入口链接到项目本体。',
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
            description: '俱乐部理念、社群约定与联系方式。',
          },
          {
            title: 'EEEEE 理念',
            path: '/eeeee/',
            description:
              'AIExpClub 的 5 个 E：探索 AI、试做 MVP、展示作品、分享经验，最后成为专家；每一个 E 单独讲一次。',
          },
          {
            title: '作者墙',
            path: '/contributors/',
            description:
              '作者墙：发布过社群月报或成员项目的作者；名单按署名去重，来自已发布的月报与成员项目。',
          },
          {
            title: '推荐项目',
            path: '/submit/',
            description:
              '推荐成员项目：让 AI 按 Skill 生成一份介绍页（HTML 加图片素材），打包发邮件即可；站点只挂介绍页，入口链接到项目所在的地方。',
          },
          {
            title: '加入俱乐部',
            path: '/join/',
            description:
              '加入俱乐部的方式：QQ 群 484088882；微信群扫码进群（群二维码 7 天内有效，过期可加管理员个微、备注 AIExpClub 拉进群）；也可以扫码关注官方小红书账号。四个入口的二维码都在这一页。',
          },
          {
            title: '加入维护组',
            path: '/contribute/',
            description:
              '加入 AIExpClub 维护组：一封邮件写清昵称、申请理由、头像和邮箱（头像可选，没有写无），即可申请一起写月报、做工具实测与维护站点。',
          },
          {
            title: '公告',
            path: '/notice/',
            description: '俱乐部公告：加入审核、社群约定、成员更新与内容授权等最新通知。',
          },
          {
            title: '建议与反馈',
            path: '/feedback/',
            description:
              '建议与反馈页：用户自己填写问题、缺陷或改进建议，经邮件客户端发送至 agent@aiexpclub.com，主题前缀「建议与反馈」。',
          },
          {
            title: '退出维护组',
            path: '/leave/',
            description:
              '退出维护组说明：退出的是维护组身份，数据只归档不删除；发一封邮件到 agent@aiexpclub.com，主题写「退出申请」，正文写名字、邮箱和原因。',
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
            title: 'AIExpClub 技能包',
            path: '/skills/aiexpclubskills/',
            description:
              '唯一的技能包，四件事收在一处：推荐成员项目（生成介绍页、打包投稿）、申请加入维护组、反馈网站或服务问题、退出维护组；收件地址统一是 agent@aiexpclub.com。把原文地址 /skills/aiexpclubskills/SKILL.md 交给 AI 即可使用；细节在四份分节原文里，按需读取：/skills/aiexpclubskills/references/01-project.md、/skills/aiexpclubskills/references/02-contributor.md、/skills/aiexpclubskills/references/03-feedback.md、/skills/aiexpclubskills/references/04-leave.md。',
          },
        ],
      },
    ],
  },
} as const;
