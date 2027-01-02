# SEO 与 GEO 规范

自然流量 = 技术可抓取 + 内容可引用 + 外部信号。本文档覆盖我们能控制的前两项中的技术基础，并给出内容与上线规范。

- **SEO（Search Engine Optimization）**：让搜索引擎发现、理解并收录页面，争取搜索结果展示与点击。
- **GEO（Generative Engine Optimization）**：让 AI 搜索、问答与生成式引擎更容易发现、理解并**引用**站点内容。

> 没有任何技术手段能保证排名或 AI 引用。`llms.txt` 等新约定仍在演进，各 AI 引擎的支持程度不同；标准 HTML、可抓取性、结构化数据与真实优质内容始终是基础。

## 1. 已落地的技术能力

| 能力                | 位置                                             | 说明                                                                  |
| ------------------- | ------------------------------------------------ | --------------------------------------------------------------------- |
| 页面 meta           | `src/shared/seo/Seo.astro` + `seo.ts`            | title、description、canonical、robots、theme-color、favicon、manifest |
| 社交分享            | `Seo.astro`                                      | Open Graph（含 1200×630 图、alt、宽高）与 Twitter Card                |
| 全站 JSON-LD 图谱   | `src/shared/seo/json-ld.ts`                      | Organization + WebSite + WebPage，`@id` 稳定关联，输出在每页          |
| 页面结构化数据      | `breadcrumbNode`、`faqNode`、`SeoInput.jsonLd`   | 面包屑、FAQ、文章时间、功能自定义节点                                 |
| robots.txt          | `src/pages/robots.txt.ts` + `robots-txt.ts`      | 允许搜索引擎抓取，显式声明 AI 爬虫策略并指向 sitemap                  |
| sitemap             | `@astrojs/sitemap`（`astro.config.mjs`）         | 自动生成 `sitemap-index.xml` / `sitemap-0.xml`，排除 404/500/draft    |
| llms.txt            | `src/pages/llms.txt.ts` + `llms-txt.ts`          | 按 [llmstxt.org](https://llmstxt.org) 约定输出站点摘要与关键页面      |
| 站点图标与 Manifest | `src/pages/site.webmanifest.ts`、`public/icons/` | 192/512/maskable/apple-touch 图标与安装清单                           |
| 品牌与分享图        | `scripts/generate-brand-assets.mjs`              | 从 `public/logo.svg` 生成 PNG logo、图标与默认 OG 图                  |
| 404 页面            | `src/pages/404.astro`                            | `noindex, follow`，不进入 sitemap                                     |
| 构建后校验          | `scripts/check-seo-output.mjs`（`postbuild`）    | 检查真实产物中的标签、JSON-LD、robots、llms、manifest 与 sitemap      |

## 2. 唯一配置入口

不要在页面或组件里硬编码品牌名、域名或默认分享图。

### `src/shared/config/site.ts`

| 字段            | 当前值                                   | 用途                                                                           |
| --------------- | ---------------------------------------- | ------------------------------------------------------------------------------ |
| `name`          | AIExpClub                                | 英文品牌名、标题后缀、JSON-LD                                                  |
| `nameZh`        | AI探索俱乐部                             | 中文品牌名、页脚品牌、Manifest 名称                                            |
| `shortName`     | AIExpClub                                | Web App Manifest 短名与页脚版权                                                |
| `alternateName` | AI探索俱乐部、AI Exp Club、AI 探索俱乐部 | 品牌别名，帮助实体识别                                                         |
| `url`           | `https://www.aiexpclub.com`              | **全站唯一站点地址**：canonical、sitemap、OG、JSON-LD、robots、llms 都从这里取 |
| `defaultTitle`  | AIExpClub · AI探索俱乐部                 | 未传 title 的页面标题（首页当前使用）                                          |
| `description`   | 见文件                                   | 默认 meta description / 分享描述 / Organization 描述                           |
| `locale`        | zh-CN                                    | `<html lang>`、og:locale、JSON-LD inLanguage                                   |
| `contactEmail`  | agent@aiexpclub.com                      | **全站唯一收件地址**：页脚、各页 mailto 与邮件模板都用它                       |
| `subjectPrefix` | 加入申请 / 建议与反馈 / 退出申请 …       | 同一收件箱的主题前缀，页面 mailto 用它分流，不再新增邮箱地址                   |
| `foundedOn`     | 2026-12-27                               | 俱乐部成立日期：页脚版权起始年份与 Organization 的 `foundingDate` 都由它算出来 |

> 域名变更时只改 `site.ts` 的 `url`，重新构建并在各搜索平台更新站点与 sitemap；旧域名应做 301 重定向。站点当前按 **HTTPS + www 域名**（`www.aiexpclub.com`）统一，裸域只做跳转。

### `src/shared/config/seo.ts`

| 配置                               | 用途                                                        |
| ---------------------------------- | ----------------------------------------------------------- |
| `defaultImage`                     | 默认分享图路径（`/og/og-default.png`）、1200×630 尺寸与 alt |
| `organization.logoPath`            | Organization 结构化数据使用的 PNG logo                      |
| `organization.sameAs`              | 官方社交主页 URL 列表，目前为空；有官方账号后务必填写       |
| `twitter.site` / `twitter.creator` | X/Twitter 账号（留空则不输出对应 meta）                     |
| `robots.allowAiCrawlers`           | 是否允许名单内的 AI 爬虫；默认 `true`                       |
| `robots.aiUserAgents`              | robots.txt 中显式分组的 AI 爬虫 User-Agent 名单             |
| `llmsTxt`                          | `/llms.txt` 的标题、摘要、详细说明与分区链接                |

## 3. 页面如何使用

所有页面都通过 `BaseLayout` 获得完整 SEO 输出，页面只需要传 props：

```astro
---
import BaseLayout from '@/layouts/BaseLayout.astro';
import { EventsPage } from '@/features/events';
---

<BaseLayout title="活动" description="AI 探索俱乐部的线下聚会、分享会与工作坊安排。">
  <EventsPage />
</BaseLayout>
```

| prop                 | 说明                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `title`              | 页面标题（不带品牌后缀）。不传则用 `defaultTitle`；传入时自动拼成「标题 · AI 探索俱乐部」；已包含品牌名则不再拼接 |
| `description`        | 页面描述。建议 50–120 个中文字符，具体说明本页内容；不传用站点默认描述                                            |
| `image` / `imageAlt` | 覆盖默认分享图。字符串（站内路径或绝对 URL）或 `{ src, alt, width, height }`                                      |
| `type`               | `website`（默认）、`article`、`profile`                                                                           |
| `noindex`            | 草稿、后台、感谢页等设为 `true`，robots 输出 `noindex, follow`                                                    |
| `canonical`          | 仅在特殊场景显式覆盖；默认由当前路径自动生成，忽略查询参数                                                        |
| `article`            | `{ publishedTime, modifiedTime, section, tags }`，配合 `type="article"`                                           |
| `breadcrumbs`        | `[{ name: '首页', path: '/' }, { name: '活动', path: '/events/' }, { name: '某活动' }]`                           |
| `jsonLd`             | 一个或多个自定义 JSON-LD 节点，会并入全站 `@graph`                                                                |

文章/活动详情页示例（示意代码，未来 `events` 功能可直接套用）：

```astro
---
import BaseLayout from '@/layouts/BaseLayout.astro';
import { faqNode } from '@/shared/seo';
import { siteConfig } from '@/shared/config/site';

const pageUrl = `${siteConfig.url}/events/first-meetup/`;
---

<BaseLayout
  title="第一次线下聚会"
  description={`${siteConfig.name}第一次线下聚会的活动回顾与要点整理。`}
  type="article"
  image="/og/events/first-meetup.png"
  imageAlt="第一次线下聚会现场"
  article={{
    publishedTime: '2026-12-20T10:00:00+08:00',
    modifiedTime: '2026-12-21T09:00:00+08:00',
    section: '活动',
    tags: ['AI', '线下活动'],
  }}
  breadcrumbs={[
    { name: '首页', path: '/' },
    { name: '活动', path: '/events/' },
    { name: '第一次线下聚会' },
  ]}
  jsonLd={faqNode(
    [{ question: '下次活动什么时候？', answer: '具体时间以活动页面公布为准。' }],
    pageUrl,
  )}
>
  <!-- 页面内容 -->
</BaseLayout>
```

注意：

- `faqNode` 里的问答必须**真实出现在页面上且用户可见**，禁止用来堆砌隐藏关键词。
- `type="article"` 时，`publishedTime` / `modifiedTime` 必须是真实日期；内容有实质修改时更新 `modifiedTime`。
- 修改文章标题、摘要或时间时，输出会随 props 自动更新；页面内仍要显示真实的时间与作者/主办方信息。

## 4. JSON-LD 图谱约定

每个页面输出一个 `<script type="application/ld+json">`，内容为 `{ "@context": "https://schema.org", "@graph": [...] }`：

1. `Organization`（`{origin}/#organization`）：品牌名、别名、logo、描述，未来补充 `sameAs` 官方主页。
2. `WebSite`（`{origin}/#website`）：站点名、地址、语言、publisher 指向 Organization。
3. `WebPage`（`{canonical}#webpage`）：页面标题、描述、url、isPartOf → WebSite、publisher → Organization、primaryImageOfPage。
4. 可选 `BreadcrumbList`：`breadcrumbs` 非空时生成，`@id` 为 `{canonical}#breadcrumb`。
5. 页面或功能附加的节点：`jsonLd` 属性，或 `faqNode(...)` 等构造器返回值。

规则：

- **只描述页面真实可见的内容**。不要伪造评分、评论、价格、常见问题、作者或日期。
- `@id` 使用稳定的绝对 URL；不要在不同页面给同一实体生成不同的 `@id`。
- 功能自己的结构化数据构造器放在对应 feature 的 `lib/` 中（例如 `features/events/lib/event-jsonld.ts`），通过 `@/shared/seo` 获取基础构造器与类型；不要把业务类型塞进 `shared/`。
- 结构化数据只是机器可读的补充，不能替代页面正文；页面正文必须包含同样的信息。
- 可以用 Google Rich Results Test、Schema Markup Validator 等工具检查语法与可识别性；不是所有类型都会产生富媒体结果。

## 5. robots.txt 与 AI 爬虫策略

当前默认策略是**全部开放**：

- `User-agent: *` → `Allow: /`，所有搜索引擎可抓取公开内容。
- 对 `seoConfig.robots.aiUserAgents` 名单中的 AI 爬虫逐个输出 `Allow: /`（默认包含 GPTBot、OAI-SearchBot、ChatGPT-User、ClaudeBot、Claude-SearchBot、PerplexityBot、Google-Extended、CCBot）。
- 末尾输出 `Sitemap: https://www.aiexpclub.com/sitemap-index.xml`。

修改方式：

- 不希望上述 AI 爬虫抓取：把 `seoConfig.robots.allowAiCrawlers` 设为 `false`，名单内爬虫会变为 `Disallow: /`；通配组仍允许普通搜索引擎。
- 需要调整名单：修改 `aiUserAgents`。AI 爬虫名称变化很快，请定期核对再更新。
- 这份名单不是全部 AI 爬虫的完整清单，robots.txt 也只是**抓取声明**，不是访问控制。若 CDN/WAF 开启了 Bot 管理或防火墙，需要在那一层确认没有拦截 AI 搜索爬虫，否则 robots.txt 允许也没有用。

## 6. sitemap 与 URL 约定

- `@astrojs/sitemap` 根据实际生成的页面自动构建；`site` 来自 `siteConfig.url`。
- `trailingSlash: 'always'`：目录式页面统一带结尾斜杠；canonical 由 `normalizePathname()` 统一生成，忽略查询参数（UTM 等不会造成重复收录）。
- 默认过滤 `/404`、`/500` 与 `/draft/` 路径，错误页不会进入 sitemap。
- 新增 `noindex` 页面时，**必须**在 `astro.config.mjs` 的 `sitemap({ filter })` 中补充过滤规则，并运行 `npm run check:seo` 确认它没有出现在 sitemap。
- 旧地址迁移在 `astro.config.mjs` 的 `redirects` 中配置；Astro 会生成带 `noindex`、`meta refresh` 与目标 canonical 的跳转页，sitemap 集成不会将其收录，`postbuild` 校验会确认跳转目标页面真实存在。
- robots.txt、llms.txt、site.webmanifest 是端点，不是页面，不会进入 sitemap（`check:seo` 会验证这一点）。
- `sitemap-index.xml` 与 `sitemap-0.xml` 只在构建产物中存在，`astro dev` 不提供 sitemap；本地验证请用 `npm run build` + `npm run preview` 或直接检查 `dist/`。
- 站点是静态输出：URL 应保持稳定，破坏性更改路径时要为旧 URL 配置重定向。

## 7. llms.txt

- 地址：`https://www.aiexpclub.com/llms.txt`，由 `seoConfig.llmsTxt` 生成。
- 结构：H1 标题、`>` 摘要、站点说明，以及若干 `## 分区` 下的 `- [标题](绝对 URL): 描述` 链接。
- 新增活动、项目、文章、招新等重要页面时，同步在 `llmsTxt.sections` 中补充入口，确保链接可达、描述与页面一致。
- llms.txt 是面向 AI 引擎的补充材料，目前并非所有 AI 引擎都会读取；保持内容简洁准确，不要把它当成关键词堆砌或隐藏页面的地方。

## 8. 内容规范（自然流量的根本）

技术 SEO 解决“能被发现和正确理解”，真正带来自然流量的还是内容。每发布一个页面，按下面检查：

### 写作

- **一页一个清晰主题**：一个 `<h1>`，其下用 `<h2>` / `<h3>` 组织层级，不跳级。
- **答案先行**：开头 2–3 句直接说明页面主题与结论/关键信息（时间、地点、适合谁、能获得什么），再展开细节。这同时有利于搜索结果摘要与 AI 引用。
- **事实明确**：活动写清时间、地点、主办方、报名方式与截止时间；项目写清目标、所用技术、产出与参与方式；文章标注作者/整理者与发布时间。
- **真实原创**：优先写活动回顾、项目复盘、实践笔记、成员经验等一手内容，避免批量 AI 生成的低价值页面。
- **引用来源**：引用论文、数据、新闻或他人的观点时附上链接与出处；AI 引擎更倾向引用来源清晰、可核验的内容。
- **及时更新**：过期信息要么更新并修改 `modifiedTime`，要么下线/重定向；不要在旧页面上长期挂着过时时间。

### 标题与描述

- 标题唯一、具体、包含主题关键词，避免每页都堆“AI 探索俱乐部”而看不出页面内容；品牌后缀由布局自动拼接。
- 描述要能独立概括页面价值，避免所有页面复制同一段默认描述。
- 不做关键词堆砌、不写与正文不符的标题或描述（标题党/欺骗性摘要会影响信任与排名）。

### 内链与导航

- 每个新页面至少从首页、栏目页或相关文章内链到达；重要页面更新 `siteConfig.nav`。
- 链接锚文本说明目标内容（例如“查看活动安排”），不要用大量“点击这里”。
- 页面之间的主题关联用链接表达；删除页面时同步清理站内链接与 `llms.txt` 条目。

### 媒体与体验

- 图片使用描述性文件名与准确的 `alt`；装饰图可留空 alt（已有 `aria-hidden`）。
- 默认分享图 1200×630、PNG/JPG；新页面自定义分享图放在 `public/og/` 下并在 `image` 中指定，建议同样保持 1200×630。
- 保持静态 HTML 输出与精简 JS（当前主题脚本很小）；避免引入体积大、阻塞首屏的第三方脚本，LCP 图片与字体不要拖慢首屏。

### 禁止

- 隐藏文字、关键词堆砌、doorway page、批量生成的空壳页面；
- 假 FAQ、假作者、假日期、假评分等“结构化数据作弊”；
- 同一内容在多个 URL 重复发布（应使用 canonical 或重定向）。

### 如何衡量 GEO 效果

- 在分析工具中观察来自 `chatgpt.com`、`perplexity.ai`、`gemini.google.com`、`copilot.microsoft.com` 等 AI 来源的引荐流量、品牌搜索量与咨询/报名转化（当前尚未接入分析工具，需要后续补上）。
- 不要只看排名：AI 引用、品牌提及、直接访问和报名转化同样重要。

## 9. 上线检查清单

```bash
npm run check      # 架构 + 格式 + 护栏测试 + 类型
npm run build      # prebuild 架构检查 → 构建 → postbuild 自动运行 check:seo
```

`npm run build` 的 `postbuild` 会运行 `node scripts/check-seo-output.mjs`，检查真实产物（标题、描述、canonical、OG/Twitter、JSON-LD 图谱、404、robots、llms、manifest、sitemap 与图片尺寸）。任何一项不通过都会让构建失败。

上线后：

1. 查看页面源代码，确认 title、description、canonical、og:image、JSON-LD 使用 `https://aiexpclub.com` 的绝对地址。
2. 验证 `https://www.aiexpclub.com/robots.txt`、`/llms.txt`、`/sitemap-index.xml`、`/og/og-default.png` 可访问且状态码为 200。
3. 在 Google Search Console、Bing Webmaster Tools 添加站点并提交 `sitemap-index.xml`；面向中国大陆用户时，按要求完成 ICP 备案并提交百度搜索资源平台。
4. 用 Google Rich Results Test / Schema Markup Validator 抽查 JSON-LD；用社交平台的分享调试工具检查卡片。
5. 接入分析工具（如 GA4 / 百度统计）与 Search Console 数据，观察索引、查询词、AI 引荐与转化。
6. 新增内容后重复第 1–5 步；重要栏目与页面上线时更新 `llmsTxt` 与导航。

## 10. 当前状态与后续事项

已落地：

- `https://aiexpclub.com` 站点地址入口与统一 canonical / sitemap。
- 默认品牌资产：官方 `logo.svg` 同时生成 PNG logo、AIEC 方块图标、favicon、Manifest 图标与 1200×630 分享图；页头使用可随主题反色的内联品牌字标。
- 首页、关于页（`/about/`）、加入俱乐部页（`/join/`）、贡献者页（`/contribute/`）、公告页（`/notice/`）、
  建议与反馈页（`/feedback/`）、
  退出维护组页（`/leave/`）、提交项目页（`/submit/`）、成员项目页（`/projects/`）、社群月报页（`/monthly/`）、
  Skills 目录页（`/skills/`）、唯一的 AIExpClub 技能包页面（`/skills/aiexpclubskills/`）与 404 页的完整 meta、
  社交卡片与 JSON-LD 图谱；关于、加入俱乐部、成为贡献者、公告、反馈、退出、Skills 目录与各 Skill 页面均含面包屑与独立 description，
  404 为 `noindex`。成员分享页 `/shares/` 已下线，相关内容改指向飞书文档，不占站点路由。
- 首页已替换为真实内容：独立默认标题、开放/免费/非盈利定位描述、三个栏目入口与最近更新；「关于」入口位于页脚。
- Skills 目录页额外输出 `ItemList` 结构化数据，列出页面上真实可见的 Skill 名称、说明与链接；每个 Skill 由
  `SKILL.md` 生成简洁的 Skill 页面与原始文件 `/skills/<name>/SKILL.md`，另有 `/skills/index.json` 机器可读目录。
  反馈页 `/feedback/` 是用户动作页、退出维护组页 `/leave/` 是只读说明页，都独立于 Skills 内容；原始 Skill 文件与 JSON 是端点，不进入 sitemap。
- 加入俱乐部页 `/join/` 额外输出 `ItemList` 结构化数据，列出页面上真实可见的四个入口（QQ 群群号 `484088882`、微信群二维码 7 天内有效 / 过期加管理员个微、管理员个微备注 `AIExpClub`、小红书官方账号）及其文案与二维码图片；
  页面 description 与 `/llms.txt` 的加入俱乐部条目同步写出这些入口信息（来源都是 `src/features/join/lib/channels.ts` 与 `join-jsonld.ts`）。
- `/llms.txt` 已加入首页、关于页、加入俱乐部页、成为贡献者页、公告页、反馈页、退出维护组页、提交项目页、Skills 目录页、Skills JSON 目录与唯一技能包页面入口，并同步俱乐部「开放、免费、非盈利」的定位。
- 字体由 Fontsource 自托管（Inter / IBM Plex Mono / M PLUS Rounded 1c），中文使用系统无衬线字体，页面不依赖 Google Fonts 外链。
- 主题在纸色底上提供 `html.dark` 深色调色板；`ThemeToggle` 切换 `localStorage.theme`，所有 Tailwind 令牌与组件语义变量同步覆盖。
- robots.txt、llms.txt、sitemap、site.webmanifest 与构建后 SEO 输出校验。

尚未完成 / 需要内容侧投入：

- 「社群月报」`/monthly/` 已上线，但还没有第一期内容：页面目前是「正在整理」的空状态，只提供栏目说明与收稿方式。
  每期是成员交来的 `public/monthly/*.html`，正文自带元数据块，站点只负责列表聚合，所以这些页面不参与站点的
  统一 SEO 输出（不注入 canonical / JSON-LD / 分享图），也没有 `Article` 结构化数据；要补的话需要在收稿
  约定里追加这些字段。
- 月报的分发走 RSS 2.0：`/monthly/feed.xml`（`src/features/monthly/lib/feed.ts` 生成），最多最近 20 期，
  每条只输出标题、摘要、期号分类与原文链接，不输出全文；`/monthly/` 页面的 `<head>` 输出
  `rel="alternate" type="application/rss+xml"` 供阅读器自动发现。feed 里的链接用 `siteConfig.url` 拼绝对地址，
  条目 `pubDate` 按北京时间当天 0 点、`guid` 就是期页地址。
- 成员项目有独立列表页 `/projects/` 与详情页 `/projects/<slug>/`，与月报一样由构建期扫描 `public/` 生成，
  内容来自成员自己交的单文件 HTML，因此同样不参与统一 SEO 输出。
- 社群内容里除月报与项目外的部分（羊毛、工具、别人的 PPT）统一放在 ima 知识库，链接见
  `siteConfig.external.imaKnowledge`；留空时首页不渲染入口。模型年鉴已从主导航、首页入口、
  站点 description 与 `/llms.txt` 下线。
- 活动、文章等内容型功能尚未实现，因此还没有对应的详情页结构化数据（`Article` / `Event`）与实际内容；功能上线时按第 3、4 节接入。
- 尚未填写官方社交主页（`organization.sameAs`）与 X/Twitter 账号，也未接入任何分析工具或 Search Console。
- 域名若启用 `www` 或更换域名，需要同步修改 `siteConfig.url` 并配置 301 重定向。
