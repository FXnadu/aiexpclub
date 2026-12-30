# 项目架构规范

本文档是 AI 探索俱乐部网站的结构约定。新增、修改或删除功能前请先阅读；代码评审与自查以本文为准。

## 1. 设计目标

网站会从首页逐步长出活动、项目、文章、成员、招新等功能。架构要保证每个功能都能被独立新增、修改和删除：

| 目标   | 落地方式                                            |
| ------ | --------------------------------------------------- |
| 解耦   | 功能之间不直接引用内部文件，只通过公共出口通信      |
| 好管理 | 一个功能的所有代码集中在同一目录；路由只负责装配    |
| 好统一 | 品牌、导航、主题、样式变量、UI 原语各自只有一处定义 |
| 好修改 | 功能内部可以自由重构，公共出口保持稳定              |
| 好删除 | 删除功能目录、路由和少量注册点即可，不留残留引用    |

整体是 **模块化单体 + 按功能垂直切分（Feature-first）**：仍然是一个 Astro 项目、一次构建，但每个业务功能像一个独立小模块。

三条底线：

1. 单向依赖：`pages → layouts / features → shared`，不反向依赖。
2. 公共出口：外部只能从 `@/features/<name>`（即该功能的 `index.ts`）导入，不深路径引用。
3. 不提前抽象：只有被复用的东西才移入 `shared/`，只被一个功能使用的代码留在功能内。

## 2. 目录总览

```text
aiexpclub/
├── docs/
│   ├── architecture.md            # 本文档
│   ├── seo-geo.md                 # SEO / GEO 规范与内容指南
│   └── submission-pipeline.md     # 投稿链路：接口表、凭证、上线步骤
├── cloud-functions/               # 服务端函数层（EdgeOne 约定目录名，不参与 src/ 的架构检查）
│   ├── api/[[default]].js         # /api/* 的 catch-all 路由与处理器
│   └── _lib/                      # env / http / pg / blob / token / mail / github
├── db/
│   └── migrations/
│       └── 0001_init.sql          # members / submissions / mail_outbox 建表（幂等，部署时自动执行）
├── public/                        # 原样复制到产物根目录的静态文件
│   ├── brand/logo.png             # 由 logo.svg 生成的 Organization logo
│   ├── icons/                     # favicon 的 PNG 版本与 Manifest 图标
│   ├── og/og-default.png          # 1200×630 默认分享图
│   ├── favicon.svg
│   └── logo.svg                   # 官方 logo（品牌资产生成来源）
├── scripts/
│   ├── check-architecture.mjs     # 架构边界检查器
│   ├── check-architecture.test.mjs
│   ├── check-seo-output.mjs       # 构建后 SEO / GEO 输出校验
│   └── generate-brand-assets.mjs  # 图标 / logo PNG / OG 图生成脚本
├── src/
│   ├── features/                  # 业务功能层：每个功能一个目录
│   │   ├── about/                 # 关于页
│   │   │   ├── components/        # 主视觉、介绍正文
│   │   │   └── index.ts           # 公共出口：外部只从这里导入
│   │   ├── contribute/            # 贡献者页：提示词、邮件模板、mailto
│   │   │   ├── components/        # ContributePage
│   │   │   └── index.ts
│   │   ├── feedback/              # 问题反馈页：用户自己填写的表单与 mailto 提交
│   │   │   ├── components/
│   │   │   └── index.ts
│   │   ├── home/                  # 首页
│   │   │   ├── components/        # 首屏、四入口、最近更新
│   │   │   ├── lib/               # 栏目详情与最近更新数据
│   │   │   └── index.ts           # 公共出口：外部只从这里导入
│   │   ├── join/                  # 加入俱乐部页：三个扫码入口
│   │   │   ├── components/        # JoinPage：二维码、群号与备注
│   │   │   ├── lib/               # channels.ts：三个入口的数据
│   │   │   └── index.ts
│   │   ├── leave/                 # 退出维护组页：退出说明与 mailto 入口
│   │   │   ├── components/        # LeavePage：说明文案与 mailto 链接
│   │   │   └── index.ts
│   │   ├── notice/                # 公告页
│   │   │   ├── components/        # NoticePage：按日期排列的公告列表
│   │   │   └── index.ts
│   │   ├── shares/                # 成员分享：资源清单与轻量提交（与提交项目分开）
│   │   │   ├── components/        # SharesPage、ShareSubmitPage
│   │   │   ├── lib/               # shares.ts：分享条目数据
│   │   │   └── index.ts
│   │   ├── skills/                # Agent Skills：技能包、目录/极简 Skill 页面与机器可读目录
│   │   │   ├── components/        # SkillsPage、SkillDetailPage
│   │   │   ├── lib/               # 查询、原始文件输出、manifest、JSON-LD
│   │   │   ├── packages/          # 每个 Skill 一个目录：<name>/SKILL.md
│   │   │   ├── schema.ts          # SKILL.md frontmatter 校验
│   │   │   └── index.ts
│   │   ├── submit/                # 投稿页：预检 → 直传 → 审核队列
│   │   │   ├── components/        # SubmitPage：身份面板、文件预检、提交状态
│   │   │   └── index.ts
│   │   ├── submissions/           # 我的投稿：状态、驳回理由、预览
│   │   │   ├── components/        # SubmissionsPage
│   │   │   └── index.ts
│   │   ├── review/                # 审核台：令牌进 sessionStorage，发布 / 驳回
│   │   │   ├── components/        # ReviewPage：队列、元数据、隔离预览
│   │   │   └── index.ts
│   ├── layouts/                   # 全站外壳（所有页面共享）
│   │   ├── BaseLayout.astro       # 接入 SEO，并按页面选择页头/页脚形态；挂载移动端 App 壳层
│   │   ├── SiteHeader.astro       # 桌面页头（≥768px）
│   │   ├── SiteFooter.astro       # 桌面页脚（≥768px）
│   │   ├── MobileAppBar.astro     # 移动端 App 顶栏：一级页面标题 / 子页面返回
│   │   └── MobileTabBar.astro     # 移动端底部 Tab 与「更多」底部抽屉
│   ├── pages/                     # 路由层：页面 + 生成型端点
│   │   ├── index.astro
│   │   ├── about.astro            # 关于页（/about/）
│   │   ├── contribute.astro       # 贡献者页（/contribute/）
│   │   ├── feedback.astro         # 问题反馈页（/feedback/）
│   │   ├── join.astro             # 加入俱乐部页（/join/）
│   │   ├── leave.astro            # 退出维护组页（/leave/）
│   │   ├── notice.astro           # 公告页（/notice/）
│   │   ├── shares.astro           # 成员分享页（/shares/）
│   │   ├── shares/
│   │   │   └── submit.astro       # 提交分享页（/shares/submit/）
│   │   ├── submit.astro           # 投稿页（/submit/）
│   │   ├── submissions.astro      # 我的投稿（/submissions/，noindex）
│   │   ├── admin.astro            # 审核台（/admin/，noindex）
│   │   ├── skills/                # Skills 路由目录
│   │   │   ├── index.astro        # Skills 目录（/skills/）
│   │   │   ├── index.json.ts      # 机器可读目录（/skills/index.json）
│   │   │   └── [slug]/
│   │   │       ├── index.astro    # 极简 Skill 页面（/skills/<name>/）
│   │   │       └── SKILL.md.ts    # 原始技能包（/skills/<name>/SKILL.md）
│   │   ├── 404.astro              # noindex 错误页
│   │   ├── robots.txt.ts          # /robots.txt
│   │   ├── llms.txt.ts            # /llms.txt（GEO）
│   │   ├── site.webmanifest.ts    # /site.webmanifest（standalone、快捷方式）
│   │   └── sw.js.ts               # /sw.js（构建期生成 Service Worker）
│   ├── shared/                    # 共享基础层：与具体业务无关
│       ├── config/
│       │   ├── site.ts            # 品牌、站点 URL、默认标题/描述、主导航
│       │   ├── mobile-nav.ts      # 移动端底部 Tab 与「更多」抽屉入口
│       │   ├── seo.ts             # 分享图、logo、AI 爬虫策略、llms.txt 内容
│       │   └── exp-words.ts       # Exp 五重释义（首页与关于页共用）
│       ├── lib/
│       │   ├── theme.ts           # 主题存储键与类型
│       │   ├── submit-api.ts      # 投稿链路的浏览器端 API 客户端（只给 <script> 用）
│       │   └── register-service-worker.ts # 生产环境 Service Worker 注册
│       ├── content/
│       │   └── meta.ts            # 月报元数据规则：构建期、服务端、浏览器共用一份
│       ├── seo/                   # SEO / GEO 模块
│       │   ├── Seo.astro          # 统一的 head 元信息组件
│       │   ├── seo.ts             # 元信息规范化与 URL 工具
│       │   ├── json-ld.ts         # Organization / WebSite / WebPage / FAQ / 面包屑
│       │   ├── robots-txt.ts
│       │   ├── llms-txt.ts
│       │   └── index.ts           # 对外公共出口
│       ├── styles/global.css      # Tailwind 入口 + 设计变量
│       └── ui/                    # 通用 UI 原语
│           ├── AppIcon.astro      # 移动端 App 壳层线性图标
│           ├── BackToTop.astro
│           ├── Button.astro
│           ├── Container.astro
│           ├── ExpWordmark.astro
│           └── ThemeToggle.astro
│   └── content.config.ts          # 内容集合注册：skills 集合指向 packages/*/SKILL.md
├── astro.config.mjs               # site、sitemap、trailingSlash、Tailwind
├── package.json
├── tsconfig.json                  # strict + @/* 别名
└── README.md
```

只创建需要的目录，不创建空占位目录。

## 3. 分层与依赖规则

```text
                ┌──────────────────────────┐
                │        pages/            │  路由与装配
                └───────┬──────────┬───────┘
                        │          │
                        ▼          ▼
                ┌─────────────┐  ┌──────────────────┐
                │  layouts/   │  │    features/     │  全站外壳 / 业务功能
                └──────┬──────┘  └────────┬─────────┘
                       │                  │
                       ▼                  ▼
                ┌──────────────────────────┐
                │        shared/           │  无业务的基础能力
                └──────────────────────────┘
```

| 所在层            | 允许导入                                                    | 不允许                                 |
| ----------------- | ----------------------------------------------------------- | -------------------------------------- |
| `src/pages/**`    | `layouts`、`features` 的公共出口、`shared`（少量）          | 业务逻辑、大段 UI 标记                 |
| `src/layouts/**`  | `shared`、其他 layouts                                      | `features`、`pages`                    |
| `src/features/**` | `shared`、本功能内部文件、其他功能的 `index.ts`（尽量避免） | `pages`、`layouts`、其他功能的内部文件 |
| `src/shared/**`   | 其他 shared、第三方依赖                                     | `features`、`layouts`、`pages`         |

正确与错误的写法：

```ts
// ✅ 通过公共出口使用功能
import { HomePage } from '@/features/home';

// ❌ 深入另一个功能的内部目录
import EventCard from '@/features/events/components/EventCard.astro';
```

- 跨功能组合优先放到 `pages`（或专门的装配组件）里完成，而不是让功能 A 直接调用功能 B。
- 确实需要跨功能通信时，只通过对方 `index.ts` 暴露的公共 API，并保证没有循环依赖。
- `src/content.config.ts` 是唯一允许直接读取各功能 `schema.ts` 的注册文件（见第 6 节）。

## 4. 功能模块的标准结构

未来新增功能使用如下模板，按需创建其中部分目录：

```text
src/features/<feature-name>/
├── components/        # 视图组件（.astro），只供本功能及公共出口使用
├── lib/               # 数据获取、过滤、排序、转换等逻辑；纯函数优先
├── content/           # 该功能的内容文件（Markdown/MDX/JSON，可选）
├── assets/            # 需要 Astro 处理的图片、字体等（可选，import 使用）
├── schema.ts          # 内容集合的 Zod schema（可选）
├── types.ts           # 功能内部类型（可选；跨功能共享的类型放 shared）
└── index.ts           # 唯一公共出口
```

示例（计划中的 events 功能，以下均为示意代码）：

```ts
// src/features/events/index.ts
export { default as EventsPage } from './components/EventsPage.astro';
export { getUpcomingEvents } from './lib/get-upcoming-events';
export { getEventStaticPaths } from './lib/get-event-static-paths';
```

```astro
---
// src/pages/events/index.astro —— 只负责路由与装配
import BaseLayout from '@/layouts/BaseLayout.astro';
import { EventsPage } from '@/features/events';
---

<BaseLayout title="活动" description="AI 探索俱乐部的近期活动">
  <EventsPage />
</BaseLayout>
```

约束：

- `index.ts` 只导出外部真正需要的东西；内部文件可自由重命名、拆分，只要出口不变。
- 组件命名使用大驼峰（`EventCard.astro`）；一个文件一个组件，默认导出。
- 功能目录名使用小写 kebab-case（`project-showcase`）。
- 页面组件（如 `EventsPage.astro`）只组合视图，不关心 `<html>`、页头页脚；这些由 `BaseLayout` 提供。
- 功能私有数据（如首页卡片数组）直接放在组件或本功能 `lib/`、`content/`，不要放进 `shared/`。

## 5. 什么时候放进 shared

只有满足以下条件之一才移入 `shared/`，否则留在功能内：

- 被两个及以上功能使用，且与具体业务无关 → `shared/ui` 或 `shared/lib`；
- 属于全站基础设施（站点配置、主题、全局样式）→ `shared/config`、`shared/lib`、`shared/styles`。

规则：

- `shared/ui` 只放展示型原语（按钮、容器、卡片、图标等），接收 props 与 slot，不导入 `astro:content`，不包含业务文案。
- `shared/lib` 放通用纯函数，按职责命名（`format-date.ts`、`cn.ts`），禁止建立 `utils.ts` 这类大杂烩文件。
- `shared` 永远不能反向依赖 `features`、`layouts` 或 `pages`。
- 不要为了“以后可能用到”而提前抽象；复制一次可以接受，第二次复用时再提升。

当前的共享项：

| 路径                                    | 职责                                                                |
| --------------------------------------- | ------------------------------------------------------------------- |
| `shared/config/site.ts`                 | 品牌、默认标题/描述、语言、站点 URL、主导航；全站唯一品牌与地址来源 |
| `shared/config/mobile-nav.ts`           | 移动端底部 Tab、中央「提交」主操作与「更多」抽屉入口                |
| `shared/config/seo.ts`                  | 默认分享图、Organization logo、社交账号、AI 爬虫策略、llms.txt 内容 |
| `shared/config/exp-words.ts`            | Exp 五重释义文案，首页与关于页共用                                  |
| `shared/lib/theme.ts`                   | 主题 localStorage 键名与 Theme 类型                                 |
| `shared/lib/register-service-worker.ts` | 生产环境注册 `/sw.js`，开发环境自动跳过                             |
| `shared/seo/*`                          | 元信息、JSON-LD 图谱、robots.txt 与 llms.txt 的生成器与类型         |
| `shared/styles/global.css`              | Tailwind 入口、Fontsource 字体、亮/暗双主题设计变量                 |
| `shared/ui/AppIcon.astro`               | 移动端壳层使用的线性图标集合，继承文字颜色与字号                    |
| `shared/ui/Button.astro`                | 主/次按钮，支持链接与按钮两种形态                                   |
| `shared/ui/Container.astro`             | 统一内容最大宽度与左右留白                                          |
| `shared/ui/ExpWordmark.astro`           | 可切换释义的 Exp 字标，提供 stage / compact 两种尺寸                |
| `shared/ui/BackToTop.astro`             | 回到顶部按钮：随滚动出现，并停靠在页脚上方                          |
| `shared/ui/ThemeToggle.astro`           | 主题切换按钮与其交互脚本                                            |

## 6. 数据与内容层

选择存储方式：

- 只有一两处、写死在组件里的展示文案 → 留在组件或功能自己的数据中，不必上内容集合。
- 多条同构内容（活动、文章、项目、成员）需要 schema 校验、查询、排序、生成详情页 → 使用 Astro 内容集合。

标准做法（`skills` 集合已按此模式落地，下面的 events 代码仅作示意）：

```ts
// src/features/events/schema.ts
import { z } from 'astro/zod';

export const eventSchema = z.object({
  title: z.string(),
  date: z.coerce.date(),
  location: z.string(),
  draft: z.boolean().default(false),
});
```

```ts
// src/content.config.ts —— 只做集合注册，不写业务逻辑
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { eventSchema } from './features/events/schema';

const events = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/features/events/content' }),
  schema: eventSchema,
});

export const collections = { events };
```

```ts
// src/features/events/lib/get-upcoming-events.ts
import { getCollection } from 'astro:content';

export async function getUpcomingEvents() {
  const events = await getCollection('events', ({ data }) => !data.draft);
  return events.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
}
```

```astro
---
// src/pages/events/[id].astro —— 动态详情页（示意）
import BaseLayout from '@/layouts/BaseLayout.astro';
import { render } from 'astro:content';
import { getEventStaticPaths } from '@/features/events';

export async function getStaticPaths() {
  return getEventStaticPaths();
}

const { entry } = Astro.props;
const { Content } = await render(entry);
---

<BaseLayout title={entry.data.title}>
  <article class="mx-auto max-w-2xl px-6 py-16">
    <Content />
  </article>
</BaseLayout>
```

数据流固定为：

```text
content/*.md ──schema 校验──> features/<name>/lib 查询/排序/过滤 ──props──> 组件渲染
远程 API / CMS ──fetch + 校验──> features/<name>/lib ──props──> 组件渲染
```

约定：

- 只有功能的 `lib`、`pages` 中的 `getStaticPaths` 可以调用 `getCollection` / `getEntry` 等数据 API；展示组件通过 props 接收数据。
- `astro:content` 不能出现在 `shared/` 和 `layouts/` 中。
- 草稿过滤、排序等属于数据逻辑，放 `lib/`；纯渲染逻辑放组件。
- 内容文件归属于功能目录，schema 与内容同处一个功能；`src/content.config.ts` 只做注册。
- 需要优化的图片放功能的 `assets/` 并用 `import` 引用；原样提供的文件（如宣传册 PDF）放 `public/<feature>/`。

## 7. 路由规范

`src/pages/` 的目录结构就是 URL 结构：

| 文件                                  | URL                                    |
| ------------------------------------- | -------------------------------------- |
| `src/pages/index.astro`               | `/`                                    |
| `src/pages/events/index.astro`        | `/events`                              |
| `src/pages/events/[id].astro`         | `/events/:id`（配 `getStaticPaths`）   |
| `src/pages/about.astro`               | `/about`                               |
| `src/pages/contribute.astro`          | `/contribute`                          |
| `src/pages/feedback.astro`            | `/feedback`                            |
| `src/pages/join.astro`                | `/join`                                |
| `src/pages/leave.astro`               | `/leave`                               |
| `src/pages/notice.astro`              | `/notice`                              |
| `src/pages/shares.astro`              | `/shares`                              |
| `src/pages/submit.astro`              | `/submit`                              |
| `src/pages/skills/index.astro`        | `/skills`                              |
| `src/pages/skills/[slug]/index.astro` | `/skills/:slug`（配 `getStaticPaths`） |
| `src/pages/skills/index.json.ts`      | `/skills/index.json`（机器可读目录）   |
| `src/pages/404.astro`                 | 404 页面                               |

- 页面文件只做三件事：导入 `BaseLayout`、导入功能公共出口、传入标题/描述等页面元信息。
- 页面里不写业务逻辑、数据请求和大段标记；这些都在 `features/<name>` 中。
- 页面标题由路由传入，例如 `<BaseLayout title="活动">`，布局会自动拼成「活动 · AIExpClub」；
  不传 title 时使用 `siteConfig.defaultTitle`。

### 7.1 Skills 约定

这里的 Skills 是**给 AI Agent 使用的技能包**，不是用户自己填写的邮件表单。用户动作页仍在
`/feedback/`、`/leave/` 等原有路由；每个 Skill 页面保持极简：只展示名称、说明与提示词原文，页脚放
原始技能包与人工入口链接，不堆叠按钮、卡片或解释性模块。

```text
src/features/skills/packages/<name>/SKILL.md   源文件：一个目录一份完整技能包
src/pages/skills/index.astro               -> /skills/index.html
src/pages/skills/[slug]/index.astro        -> /skills/<name>/index.html
src/pages/skills/[slug]/SKILL.md.ts        -> /skills/<name>/SKILL.md
src/pages/skills/index.json.ts             -> /skills/index.json
```

- **技能包格式**：`SKILL.md` 使用 YAML frontmatter。`name` 必须与目录名一致，且只能使用小写字母、数字与连字符；
  `description` 说明何时使用；**只需要这两个字段和一段提示词正文**。站点展示用的 `metadata` 整块可选，
  其中 `title`、`category`、`order`（正整数）、`humanActionLabel` / `humanActionHref`（成对出现）也都可选；
  `title` 缺省时使用 `name`，`category` 缺省时目录页不显示分类。
- **执行说明写在正文**：正文就是提示词，可以简单到一段说明，也可以按需要写出触发条件、所需信息、步骤、
  模板与安全边界；是否发送邮件、如何确认等规则由提示词自己定义。
- **提示词原样展示**：Skill 页面以转义后的 `<pre>` 展示去掉 frontmatter 的正文，避免提示词里的 `<style>`、
  `<pre>` 等示例被当作站点 HTML 执行；原始 `SKILL.md` 则保留 frontmatter 与正文原貌。
- **单一数据源**：`src/content.config.ts` 通过 glob loader 读取
  `src/features/skills/packages/*/SKILL.md`，`schema.ts` 校验 frontmatter；目录页、Skill 页面、原始文件与
  `index.json` 都由这份内容生成，不在组件模板里重复硬编码 Skill 文案。
- **新增 Skill**：新建 `src/features/skills/packages/<name>/SKILL.md` 即可自动生成目录条目、简洁 Skill 页面、
  原始 `SKILL.md` 与 JSON 清单；再按需在 `src/shared/config/seo.ts` 的 `llmsTxt` 补充入口。
  无需新增页面路由或修改 `getStaticPaths`。
- **人工入口分离**：人类用户要自己反馈或退出时仍去 `/feedback/`、`/leave/`。如果某个 Skill 有对应的人工页面，
  用 `humanActionLabel` / `humanActionHref` 在 Skill 页面页脚提供链接，而不是把表单搬进 `/skills/`。
- **URL 与工具面**：Skill 页面使用目录式 URL，可直接发给 AI 打开读取；原始技能包与 `index.json` 是独立端点，不进入 sitemap。
  不要把 Skill 页面放进 `public/` 手写 HTML，否则会绕过布局、SEO 与架构检查。

## 8. 样式规范

- Tailwind CSS 4 通过 `@tailwindcss/vite` 接入，**不使用** `tailwind.config.js`；常规布局、工具类与简单组件优先用 Tailwind。
- 视觉令牌统一在 `src/shared/styles/global.css`：`@theme static` 定义字体与 `--color-*`，`:root` / `.dark` 维护 `--paper`、`--ink`、`--blue` 等语义别名。组件不新增散落的颜色魔法值。
- 本站是纸色 / 墨色编辑风格，首页、加入页、关于页等视觉复杂的版式允许在功能组件内使用 scoped `<style>`，但必须引用上述令牌；被多个功能复用的视觉原语提升到 `shared/ui`。
- 深色模式由 `html.dark` + CSS 变量覆盖实现：`BaseLayout` 头部脚本在首次绘制前恢复 `localStorage.theme`，`ThemeToggle` 负责切换。新增颜色令牌时必须同时更新亮色与 `.dark` 两份值。
- 拉丁字体（Inter / IBM Plex Mono / M PLUS Rounded 1c）通过 Fontsource 在 `global.css` 自托管；中文使用系统无衬线字体，不引入 Google Fonts 等外链。
- 动态类名必须写完整，例如 `iconClass: 'bg-indigo-50 text-indigo-600'`；禁止 `` `bg-${color}-500` `` 这类拼接，否则 Tailwind 扫描不到。
- `global.css` 只保留 Tailwind 入口、字体与令牌、少量基础规则；页面级样式放在功能组件的 scoped `<style>`，不要堆进全局。
- 移动端 App 壳层的统一断点是 `≤767px`（桌面页头页脚隐藏，App 顶栏与底部 Tab 接管）；`global.css` 提供
  `--mobile-appbar-h` / `--mobile-tabbar-h` / `--mobile-tabbar-total-h` 安全区变量，功能页的移动端断点与其保持一致。
- 移动端 App 顶栏、底部 Tab、更多抽屉由 `layouts/MobileAppBar.astro` 与 `MobileTabBar.astro` 提供，
  页面组件只负责内容；全屏固定壳层的底部留白由 `body.has-mobile-app` 统一处理。
- 可访问性：装饰性图标加 `aria-hidden="true"`，交互控件有可读标签与 `focus-visible` 样式，语义化使用 header/main/nav/footer；装饰性动画需响应 `prefers-reduced-motion`。

## 9. 命名与导入

| 类型        | 约定                 | 示例                     |
| ----------- | -------------------- | ------------------------ |
| 功能目录    | 小写 kebab-case      | `project-showcase/`      |
| Astro 组件  | 大驼峰               | `EventCard.astro`        |
| TS 模块     | 小写 kebab-case      | `get-upcoming-events.ts` |
| 函数 / 变量 | 小驼峰               | `getUpcomingEvents`      |
| 类型 / 接口 | 大驼峰               | `EventSummary`           |
| 常量        | 大写蛇形             | `THEME_STORAGE_KEY`      |
| 内容文件    | 小写 kebab-case slug | `first-meetup.md`        |

- 跨目录导入统一用别名 `@/`（指向 `src/`），例如 `@/shared/ui/Button.astro`、`@/features/home`。
- 同一目录内使用相对路径 `./`。
- 别名在 `tsconfig.json` 的 `paths` 中配置，新增别名前先确认确有必要。
- TypeScript 模块导入不写扩展名；Astro 组件导入保留 `.astro`。

## 10. 配置与环境变量

- 全站品牌、描述、导航：`src/shared/config/site.ts`。
- 功能自己的常量/配置：放在该功能的 `lib/` 或同名 `config.ts`，不要污染站点配置。
- 构建、集成、适配器：`astro.config.mjs`。
- 环境变量：只有 `PUBLIC_` 前缀的变量会暴露到客户端；密钥绝对不要加 `PUBLIC_`，也绝不提交 `.env`。新增变量时同步更新 `.env.example`（首次出现环境变量时创建）。
- 客户端代码不直接读取 `process.env`；使用 `import.meta.env.PUBLIC_*`。变量增多后可以迁移到 Astro 的 `astro:env` 做类型化校验。

## 11. 新增功能的步骤

1. 建目录 `src/features/<name>/`，按需创建 `components/`、`lib/`、`content/`、`assets/`、`schema.ts`、`types.ts`。
2. 写视图与数据逻辑，功能只依赖 `shared/`。
3. 在 `index.ts` 导出外部要用的页面组件与查询函数。
4. 如果新增 URL，在 `src/pages/` 新增只做装配的路由文件；动态页面用 `getStaticPaths`。
5. 内容型功能：建 `content/` 与 `schema.ts`，在 `src/content.config.ts` 注册集合，`lib` 中提供查询函数。
6. 需要出现在主导航时，改 `shared/config/site.ts` 的 `nav`。
7. 运行 `npm run check` 和 `npm run build`，检查浅色/深色、移动端与键盘焦点。
8. 只被本功能使用的资源和代码不要放进 `shared/`。

## 12. 删除功能的步骤

1. 全局搜索功能名与路由，处理所有引用：其他功能的链接、`shared/config/site.ts` 的导航、`src/content.config.ts` 的集合注册、环境变量等。
2. 删除 `src/pages/` 下该功能的专属路由文件/目录。
3. 删除 `src/features/<name>/` 整个目录。
4. 删除该功能专属的静态资源（`public/<name>/`、全局 CSS 中仅它使用的规则、`package.json` 中仅它依赖的包）。
5. 检查 `shared/` 里是否留下只有它在用的组件/函数：没有其他引用的就一并删除；仍被使用的保留。
6. 运行 `npm run check` 与 `npm run build`，确认没有悬空引用。

因为功能内部文件不会被外部深路径引用，删除时无需逐文件排查；只需处理「路由、导航、内容注册、共享资源、依赖」这几个固定注册点。

## 13. 质量门禁与自动化约束

约定不靠自觉，而靠五层防线：编辑时提示 → 本地命令失败 → 启动构建拦截 → 提交被拦 → CI 阻断。

### 13.1 五层防线

| 时机         | 机制                                                                     | 违反后果                                                                  |
| ------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| 编辑时       | TypeScript strict（含未使用变量检查）+ `astro check`、Astro VS Code 扩展 | 类型、组件属性、模板、未使用的变量/导入直接标红                           |
| 手动运行命令 | `npm run check`（架构检查 + 格式 + 护栏测试 + 类型检查）                 | 任一项失败即输出问题位置并以非零退出码结束                                |
| 启动 / 构建  | `predev`、`prebuild` 自动运行架构检查；`postbuild` 运行 SEO 输出校验     | 有边界违规时启动/构建直接失败；SEO / GEO 产物不合格时构建失败             |
| 提交         | `.githooks/pre-commit` 运行 `npm run check`                              | 提交被拒绝；仅可在紧急情况下用 `git commit --no-verify` 跳过，CI 仍会拦截 |
| CI           | `.github/workflows/ci.yml` 在 push / PR 时运行检查与构建                 | 检查失败即红灯；在 GitHub 启用分支保护后成为合并前的硬性门禁              |

自动化只能发现结构与格式问题，无法判断业务边界是否合理、共享抽象是否过早、交互是否可用。
这些由评审人对照第 2–6 节与自检清单判断。

### 13.2 命令

```bash
npm run check        # 全套门禁：check:arch + format:check + test + check:types
npm run check:arch   # 只跑架构边界检查（scripts/check-architecture.mjs）
npm run check:types  # 只跑 astro check：类型与模板诊断
npm run check:seo    # 构建后校验 dist 中的 SEO / GEO 产物（需先 npm run build）
npm run format       # Prettier 自动格式化
npm run format:check # Prettier 只检查不改写
npm test             # 验证架构检查器自身规则的一组测试
npm run build        # 生产构建：prebuild 架构检查 → astro build → postbuild SEO 校验
```

构建链路中的两道自动门禁：`prebuild` 检查分层与功能边界，`postbuild` 运行
`scripts/check-seo-output.mjs`，校验真实产物里的 title / description / canonical / OG / JSON-LD /
robots / llms / sitemap / manifest 与分享图尺寸。两者的规则与内容规范分别见本文档与
[seo-geo.md](seo-geo.md)。

`npm run check` 的步骤：

| 顺序 | 步骤           | 作用                                                             |
| ---- | -------------- | ---------------------------------------------------------------- |
| 1    | `check:arch`   | 用 TypeScript 解析器检查分层、公共出口、命名与内容注册           |
| 2    | `format:check` | 校验 Prettier 格式，不通过时运行 `npm run format`                |
| 3    | `npm test`     | 运行 `scripts/check-architecture.test.mjs`，确认护栏规则没有失效 |
| 4    | `check:types`  | `astro check`，类型与模板诊断                                    |

### 13.3 架构检查器能拦什么

`scripts/check-architecture.mjs` 读取 `.astro` 的 frontmatter 与 `<script>` 块，以及
`.ts / .tsx / .js / .mjs` 文件中的静态导入、再导出、动态 `import()` 与 `require()`，
按真实解析后的路径判断所属层。被注释掉的导入不会误报，写在 `<script>` 里的导入同样会被检查。

| 规则编号                 | 拦截内容                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `layer/direction`        | 反向或越层依赖：shared → feature、layout → feature、feature → layout/page、pages → 未允许的层等           |
| `features/public-entry`  | 深路径引用其他功能内部文件（如 `@/features/events/components/...`），以及功能目录缺少 `index.ts` 公共出口 |
| `features/naming`        | 功能目录名不是小写 kebab-case                                                                             |
| `features/structure`     | `src/features/` 下直接放文件而不是功能目录                                                                |
| `features/cross-feature` | 功能通过公共出口引用另一个功能：**只警告不失败**，提示评审人判断是否应由 pages 装配                       |
| `src/top-level-layer`    | `src/` 下出现未定义的顶层目录，或导入了未定义层                                                           |
| `content/registry-only`  | `content.config.ts` 导入了功能 schema / shared 之外的内容（例如功能 UI 组件）                             |
| `layers/no-content-api`  | `shared/` 或 `layouts/` 导入了 `astro:content`（包括写在 `<script>` 里）                                  |
| `imports/resolved`       | 本地导入无法解析（路径写错、别名失效）                                                                    |

规则本身由 `scripts/check-architecture.test.mjs` 覆盖：反向依赖、深路径、缺少出口、命名错误、
`astro:content` 越层、动态导入、注释误报、内容注册表越界等场景都有对应测试，防止护栏本身失效。
新增或调整架构规则时，必须同时修改并评审三处：**本文档、检查器脚本、测试用例**。

### 13.4 格式、编辑器与人工检查

- Prettier（`prettier.config.mjs`、`.prettierignore`）统一格式，`format:check` 在本地门禁与 CI 中强制执行。
- `.editorconfig` 约束缩进、换行与编码；`.vscode/extensions.json` 推荐 Astro、Tailwind CSS IntelliSense、EditorConfig 三个扩展。
- 新功能或重构至少人工验证：移动端宽度、深色/浅色模式、键盘焦点、链接可达。
- ESLint 与 `features/*/lib` 的单元测试尚未引入：等业务逻辑变复杂后再加，避免过度工程化。
  可选方案（`eslint-plugin-boundaries`、dependency-cruiser）与现有脚本可并行，但不要删掉现有门禁。

### 13.5 启用与维护

- **提交前检查**：Git 仓库已初始化（`main`），并已运行 `npm run hooks:install` 设置
  `core.hooksPath=.githooks`；新克隆的环境需要再执行一次 `npm run hooks:install`，
  macOS/Linux 如遇权限问题执行 `chmod +x .githooks/pre-commit`。
  本地钩子可以被 `--no-verify` 跳过，所以它只是早反馈，不是最终保障。
- **远程门禁**：推送到 GitHub 后，在仓库 Settings → Branches 为默认分支开启分支保护，
  将 `CI / verify` 设为 Required status check。
- **部署门禁**：部署平台的构建命令保持 `npm run build`（会先执行 `prebuild` 架构检查），
  不要改成直接调用 `astro build` 绕过门禁。
- **不要只依赖本地钩子**：CI 才是无法绕过的最终硬门禁；生产发布前必须让 `npm run check` 与
  `npm run build` 通过。

### 13.6 架构自检清单

- [ ] 新功能在 `src/features/<name>/` 内，没有新建 `src/components`、`src/utils` 之类的大杂烩目录。
- [ ] `pages` 只做装配，没有业务逻辑与大段标记。
- [ ] 跨功能导入只走对方 `index.ts` 的公共出口。
- [ ] `shared` 没有反向引用 `features`、`layouts`、`pages`。
- [ ] 新增内容集合已在 `src/content.config.ts` 注册并带 schema。
- [ ] 移入 `shared` 的代码确实被复用，且不含业务文案与业务类型。
- [ ] 删除功能时已清理路由、导航、内容注册与专属资源。
- [ ] 修改架构规则时，文档、检查器、测试三处同步更新。
- [ ] 新增页面有唯一的 title / description；noindex 页面已加入 sitemap 过滤。
- [ ] 涉及 SEO / GEO 的改动已阅读 [seo-geo.md](seo-geo.md)，且 `npm run build`（含 postbuild 校验）通过。
- [ ] `npm run check` 与 `npm run build` 通过。

## 14. 服务端函数层（`cloud-functions/` 与 `db/`）

站点本身是纯静态的，唯一需要服务器的部分是投稿链路。它不放在 `src/` 里，因为它既不是页面
也不是 UI，运行环境也不同：EdgeOne 的 Node Functions 会把 `cloud-functions/` 单独打包成一个
catch-all 函数执行。

### 14.1 为什么不在 `src/`

- `src/` 的检查器按 Astro 的分层规则工作；`cloud-functions/` 是 Node 运行时产物（ESM、`node:crypto`、
  `pg`），混进 `src/` 会让「pages 只能 import feature 公共出口」这条规则失去意义。
- 但它也不能乱长。仍然只有两层：`api/` 放路由，`_lib/` 放能力，`_lib` 之间单向依赖。

### 14.2 允许的依赖

| 位置                    | 可以 import                                                          | 不能 import                     |
| ----------------------- | -------------------------------------------------------------------- | ------------------------------- |
| `cloud-functions/api/`  | `./_lib/*`、`src/shared/content/meta.ts`                             | `src/features/`、`src/layouts/` |
| `cloud-functions/_lib/` | Node 内置、`pg`、`@edgeone/pages-blob`、`src/shared/content/meta.ts` | `api/`、`src/features/`         |
| `src/**`                | 不允许 import `cloud-functions/`                                     | —                               |

唯一的跨层共享是 `src/shared/content/meta.ts`：同一份元数据规则被构建期扫描、上传接口和投稿页
三处使用。它必须保持零依赖、不使用 Node API，否则浏览器端跑不了。

### 14.3 加一个接口的步骤

1. 在 `cloud-functions/api/[[default]].js` 写 `handleXxx`，失败一律 `problem(status, message)`；
2. 在文件末尾 `routes` 表加一条正则，具体路径写在宽匹配前面；
3. 需要新能力时在 `_lib/` 加模块，不要往 `api/` 里塞 SQL 或 HTTP 细节；
4. 同步 [submission-pipeline.md](submission-pipeline.md) 的接口表；
5. 本地 `npm run api:dev` 验证，再跑 `npm run check` 与 `npm run build`。

### 14.4 数据库

`db/migrations/0001_init.sql` 是唯一建表来源，三张表：`members`（身份）、`submissions`（投稿状态机）、
`mail_outbox`（发信队列，`dedupe_key` 唯一键做幂等）。

状态机：`pending → validated → published`，`validated → rejected`，超时未完成上传 → `abandoned`。
改表结构时同步改 `handleApprove` / `handleReject` 的状态判断，否则会出现「按钮能点、发布失败」。

### 14.5 部署位置与平台约束

静态产物与 `cloud-functions/` 一起交给 EdgeOne Pages（国际版，全球可用区不含中国大陆）。
国内服务器只做出站：轮询 `mail_outbox` 并用企业邮 SMTP 发信，不接收任何入站邮件。
没有邮箱服务商时不影响上线：管理员在 `/admin/` 的「待发邮件」里复制链接人工投递，
`mail_outbox` 就是待投递队列，链路一样闭环。
配置全部写在 `edgeone.json`，具体操作步骤见 [deploy.md](deploy.md)。

平台有几条硬约束会影响这个目录，改结构时先看这里：

| 约束                               | 结论                                                                                                                                                   |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 函数目录必须叫 `cloud-functions/`  | 改名即路由失效。`api/hello.js` → `/api/hello`，`[[default]].js` 是 catch-all                                                                           |
| 静态路由优先于函数路由             | `src/pages/` 里的 `/api/` 页面会盖掉函数；接口不要做成页面                                                                                             |
| 路由大小写敏感                     | 前端一律小写                                                                                                                                           |
| 单请求 body 上限约 6MB             | 所以 HTML 走 `createUploadUrl` 预签名直传 Blob；超大文件才回落到表单，且超过 5MB 会被元数据规则先拦                                                    |
| `nodeVersion` 只能填官方列表       | 项目 `engines` 要求 `>=22.23.4`，因此填 `24.11.0`（22.x 系列最高只到 22.21.1）                                                                         |
| 环境变量不在 `process.env`         | 入口先 `primeEnv(context.env)`，`_lib/env.js` 统一读；不要在 handler 里直接摸 `process.env`                                                            |
| `headers` 上限 30 条               | 用三条带后缀的通配符（`/monthly/monthly-*.html` 等，官方支持）给已发布 HTML 加 CSP `sandbox`（不打开 `allow-same-origin`），`/monthly/` 列表页不受影响 |
| `schedules` 不能自定义 header      | `/api/internal/cleanup` 要 `x-internal-token`，所以定时清理仍由国内机器的 cron 打，不用平台定时任务                                                    |
| `integrations.postgres.migrations` | 指向 `db/migrations`，生产部署构建成功后按文件名顺序执行；不记迁移表，脚本必须幂等                                                                     |

发布链路因此是「服务端提 commit → CI 过门禁 → 部署」：`handleApprove` 用 GitHub contents API 把
`public/monthly/<文件>` 与重建后的列表一起提交到 `main`，`.github/workflows/ci.yml` 的 `deploy` job
在 `verify` 通过后调 `edgeone pages deploy`。EdgeOne 侧不要额外开 Git 自动部署，否则会绕过门禁。

## 15. 当前状态与演进路线

- 已落地：`home`、`about`、`contribute`、`join`、`notice`、`shares`、`feedback`、`leave`、`submit`、
  `submissions`、`review`、`skills` 功能、全站布局与页头页脚、共享 UI 原语、站点配置、主题切换、类型检查。
- 已落地：首页与关于页 `/about/`、首版纸色/墨色视觉；全局颜色、字体、行高变量集中在
  `src/shared/styles/global.css`。首页页头首屏隐藏并在 hero 滚出后出现，页脚使用栏目导航与底部渐变；
  关于页保留常驻吸顶页头，两者共用页头、页脚与按钮组件，通过 props 选择形态。
- 已落地：首页与关于页共用的 `ExpWordmark` 动画字标与 `BackToTop` 已按复用规则移入 `shared/ui/`。
- 已落地：加入俱乐部页 `/join/` 使用全站页头与页脚，承接原来首页的「加入我们」区块：QQ 群、微信群与管理员个微
  三个二维码集中在 `src/features/join/lib/channels.ts`，首页不再展示二维码；页脚与移动端「更多」抽屉的
  「加入俱乐部」入口都指向该页。
- 已落地：贡献者页 `/contribute/` 使用全站页头与页脚，沿用原加入页的邮件流程，提示词与邮件模板
  由 `siteConfig.contactEmail` 与 `siteConfig.subjectPrefix.join` 统一生成；页脚「参与」列的
  「加入维护组」与移动端「更多」抽屉指向该页。
- 已落地：公告页 `/notice/` 使用全站页头与页脚，公告内容集中在
  `src/features/notice/components/NoticePage.astro`；页脚提供「公告」入口，sitemap 与 `llms.txt` 同步收录。
- 已落地：成员分享页 `/shares/` 使用全站页头与页脚，清单数据集中在 `src/features/shares/lib/shares.ts`
  （HTML 文件放 `public/shares/`，`href` 也可指向站外链接）。页面顶部「上传我的分享」指向
  `/shares/submit/` 的提交分享流程：分享是「一条资源」（羊毛、工具、别人做的 PPT、自己做的 HTML），
  只需三行模板（标题 / 一个 HTML（链接或附件）/ 分享人）＋ mailto 主题「成员分享」前缀，收件
  `siteConfig.contactEmail`，不生成作品介绍页；投稿都走 `/submit/`，分享通道仍在改造中，先保持邮件。
  栏目入口由 `site.ts` 的 `nav` 驱动，页头、页脚「栏目」列、首页站点索引与「栏目介绍」同步出现。
- 已落地：问题反馈页 `/feedback/` 使用全站页头与页脚，正文为窄栏反馈表单；问题描述通过邮件客户端发送到
  `siteConfig.contactEmail`（主题前缀「问题反馈」），页脚提供「反馈」入口，`llms.txt` 与 sitemap 同步收录。
  它是用户动作页，不是 Skill。
- 已落地：退出维护组页 `/leave/` 使用全站页头与页脚，正文为只读说明：退出的是贡献者 / 维护者身份，
  数据只归档不删除；微信说一声，或按 `mailto` 发一封主题「退出申请」的邮件到 `siteConfig.contactEmail`。
  页脚与移动端「更多」不再放显眼入口，入口收敛到贡献者页的一句话；`llms.txt` 与 sitemap 仍收录该页。
- 已落地：投稿页 `/submit/` 使用全站页头与页脚，改成「交一个 HTML」：选文件后浏览器里直接跑
  `validateMonthlyDocument`（与构建期、服务端同一份规则），预检通过才允许提交，随后
  `sign → 直传 Blob / 表单兜底 → complete` 进审核队列。身份只要邮箱：成员登记 → 激活链接 → 长期投稿密钥
  `mk_…`，日常靠 `aec_session` cookie。元数据不再重复填写，全部来自 HTML 里的
  `<script id="aiexpclub-monthly">` 块。
- 已落地：我的投稿 `/submissions/`（noindex）只读自己那份清单：状态、驳回理由、发布路径与隔离预览；
  审核台 `/admin/`（noindex）用 `ADMIN_TOKEN` 进 sessionStorage，左侧队列右侧 `srcdoc` 预览，
  发布 = 服务端去 GitHub 提一次 commit，CI 通过才上线。接口与凭证见
  [submission-pipeline.md](submission-pipeline.md)。
- 已落地：Agent Skills 目录 `/skills/` 与 `src/content.config.ts` 的 `skills` 集合。技能包
  `aiexpclub-submit-project`、`aiexpclub-monthly-report`、`contribute`、`submit-feedback`、`leave` 位于
  `src/features/skills/packages/<name>/SKILL.md`，自动生成目录页、极简 Skill 页面、原始 `SKILL.md` 与
  `/skills/index.json`；页面只展示标题、说明与提示词原文，反馈、退出、提交、贡献者的人工入口放在页脚。
  Skill 本身只包含给 AI 的指令、边界与确认步骤，不包含表单或直接发送逻辑。
- 已落地：字体改为 Fontsource 自托管（Inter / IBM Plex Mono / M PLUS Rounded 1c），移除 Google Fonts 外链，
  中文使用系统无衬线字体栈。
- 已落地：架构自动门禁（`scripts/check-architecture.mjs` + 测试）、Prettier 格式检查、CI 工作流、
  可用 `npm run hooks:install` 启用的提交前钩子。
- 已落地：SEO / GEO 模块（页面 meta、JSON-LD 图谱、robots.txt、llms.txt、sitemap、Web App Manifest、
  404 noindex、品牌图标与默认分享图），以及 `postbuild` 的 SEO 输出校验；规范见 [seo-geo.md](seo-geo.md)。
- 尚未落地：活动、文章等其他内容集合；`src/content.config.ts` 目前只注册 `skills` 集合。
- 尚未落地：ESLint、`features/*/lib` 的单元测试、官方社交主页与 X/Twitter 账号、分析工具接入。
- Git 仓库已初始化（`main` 分支），`core.hooksPath=.githooks` 已设置；首个提交尚未创建，需先配置
  `user.name` / `user.email`。钩子内的实际执行受 DSH 沙箱限制时，请在普通终端提交。
- 首页已落地首屏双栏、四行「栏目介绍」与最近更新；细节调整改 `src/features/home/`，栏目数量与列表改
  `src/features/home/lib/content.ts`（站内栏目按 `site.ts` 的 `nav` 生成，站外入口「知识库」在 `EXTERNAL_SECTIONS` 里）。关于页细节调整改 `src/features/about/`；加入俱乐部页改
  `src/features/join/`；贡献者页改 `src/features/contribute/`；公告内容调整改 `src/features/notice/`；反馈页改 `src/features/feedback/`；
  退出页改 `src/features/leave/`；提交项目页改 `src/features/submit/`；
  Agent Skill 内容改 `src/features/skills/packages/<name>/SKILL.md`；
  目录/详情视图、查询与 JSON 清单改 `src/features/skills/components/` 与 `lib/`。
- 主导航已统一为「社群月报 / 成员项目 / Skills」，关于页入口在页脚；模型年鉴与知识库都已从主导航下线，
  详情先留在 `src/features/home/lib/content.ts`，恢复时把对应路径加回 `site.ts` 的 `nav` 即可（序号按导航顺序自动生成）。
  知识库不自建页面：首页「栏目介绍」最后一行是站外入口，链接填在 `siteConfig.external.imaKnowledge`（ima 知识库），
  留空时该行渲染为不可点击的「链接待补」，Hero 右侧索引也不会出现它。
  `monthly`（社群月报）已上线：`src/features/monthly/` 承载页面，路由是 `src/pages/monthly.astro`；
  期目不写死在代码里，`lib/monthly.ts` 在渲染时扫 `public/monthly/*.html`，读每个文件头部的
  `<script type="application/json" id="aiexpclub-monthly">` 元数据（规范在 Skill
  `aiexpclub-monthly-report` 里），不合格的文件跳过并告警。`public/` 下的文件不参与 Vite 模块图，
  新增一期后需要重启 dev 或重新构建才会出现在列表里。
  订阅走 `lib/feed.ts` 生成 RSS 2.0：路由 `src/pages/monthly/feed.xml.ts` → `/monthly/feed.xml`，
  与列表同一份扫描数据，最多最近 20 期，每条只输出标题、`<dc:creator>`、摘要与原文链接（不输出全文）；
  `/monthly/` 相关页面的 `<head>` 会自动带上 `rel="alternate" type="application/rss+xml"`（见 `Seo.astro`），
  页脚「更多」与 `/llms.txt` 也有入口。
  `contributors`（贡献者）已上线：`src/features/contributors/` 承载页面，路由是 `src/pages/contributors.astro`，
  页脚「更多」列入口。页面只渲染圆形头像与昵称，不做统计；名单手工维护在 `lib/contributors.ts` 的
  `CONTRIBUTORS` 数组里（`{ name, avatar? }`），`avatar` 留空时由 `monogram()` 取昵称首字画圆圈占位。
  成员项目页面尚未实现，首页与页头目前链接到对应路径，待 `projects` feature 与路由接入后即可直达；Skills 目录已上线。
- 后续候选功能（各自一个独立 feature，互不依赖）：`projects` 成员项目、`knowledge` 知识库、
  `yearbook` 模型年鉴，以及活动、文章、成员、招新等。每个功能上线时按第 11 节执行。
