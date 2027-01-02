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
│   └── submission-pipeline.md     # 内容上线流程：收稿命令、发布路径、CSP
├── public/                        # 原样复制到产物根目录的静态文件
│   ├── brand/logo.png             # 由 logo.svg 生成的 Organization logo
│   ├── icons/                     # favicon 的 PNG 版本与 Manifest 图标
│   ├── og/og-default.png          # 1200×630 默认分享图
│   ├── favicon.svg
│   └── logo.svg                   # 官方 logo（品牌资产生成来源）
├── scripts/
│   ├── accept.mjs                 # 收稿：解包 zip → 校验元数据与素材 → 落到 public/ 对应目录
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
│   │   ├── feedback/              # 建议与反馈页：用户自己填写的表单与 mailto 提交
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
│   │   ├── skills/                # Agent Skills：技能包、目录/极简 Skill 页面与机器可读目录
│   │   │   ├── components/        # SkillsPage、SkillDetailPage
│   │   │   ├── lib/               # 查询、原始文件输出、manifest、JSON-LD
│   │   │   ├── packages/          # <name>/SKILL.md 入口 + <name>/references/*.md 分节原文
│   │   │   ├── schema.ts          # SKILL.md frontmatter 校验
│   │   │   └── index.ts
│   │   ├── submit/                # 推荐项目说明页：纯静态，只讲收什么与怎么交（细节在 Skill 里）
│   │   │   ├── components/        # SubmitPage：提示词、邮件入口
│   │   │   ├── lib/               # copy.ts：说明文案
│   │   │   └── index.ts
│   ├── layouts/                   # 全站外壳（所有页面共享）
│   │   ├── BaseLayout.astro       # 接入 SEO，渲染全站唯一的页头/页脚；挂载移动端 App 壳层
│   │   ├── SiteHeader.astro       # 桌面页头（≥768px）
│   │   ├── SiteFooter.astro       # 桌面页脚（≥768px）
│   │   ├── MobileAppBar.astro     # 移动端 App 顶栏：一级页面标题 / 子页面返回
│   │   └── MobileTabBar.astro     # 移动端底部 Tab 与「更多」底部抽屉
│   ├── pages/                     # 路由层：页面 + 生成型端点
│   │   ├── index.astro
│   │   ├── about.astro            # 关于页（/about/）
│   │   ├── contribute.astro       # 贡献者页（/contribute/）
│   │   ├── feedback.astro         # 建议与反馈页（/feedback/）
│   │   ├── join.astro             # 加入俱乐部页（/join/）
│   │   ├── leave.astro            # 退出维护组页（/leave/）
│   │   ├── notice.astro           # 公告页（/notice/）
│   │   ├── submit.astro           # 推荐项目说明页（/submit/，纯静态）
│   │   ├── skills/                # Skills 路由目录
│   │   │   ├── index.astro        # Skills 目录（/skills/）
│   │   │   ├── index.json.ts      # 机器可读目录（/skills/index.json）
│   │   │   └── [slug]/
│   │   │       ├── index.astro    # 极简 Skill 页面（/skills/<name>/）
│   │   │       ├── SKILL.md.ts    # 原始技能包（/skills/<name>/SKILL.md）
│   │   │       └── references/
│   │   │           └── [file].md.ts  # 分节原文（/skills/<name>/references/<file>.md）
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
│       │   └── register-service-worker.ts # 生产环境 Service Worker 注册
│       ├── content/
│       │   └── meta.ts            # 内容元数据规则：构建期扫描与收稿命令共用一份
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
| `shared/config/mobile-nav.ts`           | 移动端底部 Tab、中央「推荐」主操作与「更多」抽屉入口                |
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
| `src/pages/shares.astro`              | 已下线（成员分享并进知识库）           |
| `src/pages/submit.astro`              | `/submit`（推荐项目说明，纯静态）      |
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
src/features/skills/packages/<name>/SKILL.md   源文件：入口，只做分流（写清四件事各自读哪一份）
src/features/skills/packages/<name>/references/*.md   分节原文：按需读取的细节
src/pages/skills/index.astro               -> /skills/index.html
src/pages/skills/[slug]/index.astro        -> /skills/<name>/index.html
src/pages/skills/[slug]/SKILL.md.ts        -> /skills/<name>/SKILL.md
src/pages/skills/[slug]/references/[file].md.ts -> /skills/<name>/references/<file>.md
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
- **渐进披露**：`SKILL.md` 是入口，只放意图分流表、四节共用的底线，以及「分节打不开时的底线」
  （每节几句最低要求，保证不会 fetch 链接的 AI 也能把事做对而不跑偏）；每件事的取值、步骤、模板与自检放在
  `packages/<name>/references/<file>.md`，AI 判断出是哪件事后只读对应那一份。
  入口里引用分节一律写绝对地址（`https://www.aiexpclub.com/skills/<name>/references/<file>.md`），
  因为 AI 拿到的可能只有 `SKILL.md` 的 URL，相对路径未必能解析；`astro dev` 输出时会把该域名换成站内相对路径，
  免得本地点开看到的是线上旧文件（生产构建不改）。分节文件由
  `src/pages/skills/[slug]/references/[file].md.ts` 原样输出（`text/markdown; charset=utf-8`），
  与 `SKILL.md` 一样不进 sitemap；`packages/**/*.md` 都在 `.prettierignore` 里，属于人工编写的提示词内容。
  分节也出现在人/机器看得到的面上：Skill 页面页脚列出各分节链接，`/skills/index.json` 每个技能带
  `references` 数组，`/llms.txt` 的技能条目写明四个分节地址。
  护栏在 `scripts/check-content.mjs` 的 `skill/*` 规则：分流表与分节一一对应（缺文件、孤儿文件都报错），
  分节非空、无 frontmatter、UTF-8、文件名合规、单份 ≤ 32KB。
- **当前只有一个技能包**：`src/features/skills/packages/aiexpclubskills/` 把「推荐成员项目 / 成为贡献者 /
  建议与反馈 / 退出维护组」四件事收在一处，`SKILL.md` 开头先做意图分流，正文只有共用底线；
  四件事各自的细节在 `references/01-project.md`、`02-contributor.md`、`03-feedback.md`、`04-leave.md`。
  新增能力优先往这个包里加一份 references 与一行分流，不要为每件小事单开技能包，避免用户手里散着一堆链接。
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
- **站点没有运行时环境变量**：没有数据库、没有服务端函数、没有账号体系，构建只需要 Node 与依赖。
  唯一与外部服务相关的配置是 CI 里的部署凭证（`EDGEONE_API_TOKEN` / `EDGEONE_PROJECT`），
  它们只存在仓库的 Secrets / Variables 里，不进代码、也不进 `.env`。
- 客户端代码不直接读取 `process.env`；需要公开的常量放 `shared/config/` 或 `import.meta.env.PUBLIC_*`。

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

## 14. 纯静态边界与平台约束

站点**没有服务端**：没有数据库、没有函数、没有账号体系、没有上传接口。所有页面在构建期生成，
所有内容都是仓库里的文件。这条边界是有意为之——它去掉了密钥、迁移、会话、发信这一整类维护成本。

### 14.1 内容怎么进来

内容只有一条路：**文件进仓库**。

1. 成员把「页面文件夹」（`index.html` + 素材）压成 zip，作为邮件附件发到 `agent@aiexpclub.com`；
2. 管理员在本地跑 `npm run accept -- <zip>`：解包、跑 `validatePostDocument` 校验元数据、核对素材齐全，按 kind 落到
   `public/projects/<slug>/`（整个文件夹）或 `public/monthly/monthly-<issue>.html`（单文件），已存在则拒绝覆盖；
3. `git add` + commit + push；
4. CI 过门禁后部署，构建期扫描目录生成列表页。

因此「发布」= 一次 commit，回滚 = `git revert`，审计 = `git log`，不需要额外的后台或状态机。

### 14.2 唯一跨层共享的规则

`src/shared/content/meta.ts` 是元数据规则的唯一来源，被构建期扫描（`projects.ts` / `monthly.ts`）
与收稿命令（`scripts/accept.mjs`）共用。它必须零依赖、不使用 Node API，这样两边都能加载。
素材体检（文件是否真在文件夹里、体积与文件数）必须读文件系统，所以放在
`src/features/projects/lib/package.ts`，另在 `scripts/accept.mjs` 里镜像一份；上限统一取自 `META_LIMITS`。

### 14.3 平台约束

静态产物交给 EdgeOne Pages（国际版，不含中国大陆），配置全在 `edgeone.json`，步骤见 [deploy.md](deploy.md)。

| 约束                          | 结论                                                                                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `nodeVersion` 只能填官方列表  | 项目 `engines` 要求 `>=22.23.4`，因此填 `24.11.0`（22.x 系列最高只到 22.21.1）                                                                |
| `headers` 上限 30 条          | 用带后缀的通配符给已发布 HTML 加 CSP `sandbox`（不打开 `allow-same-origin`），列表页不受影响；成员 HTML 必须走这条头                          |
| 发布页路径必须与 CSP 规则一致 | 目前三条规则：`/monthly/monthly-*.html`、`/projects/*/`、`/projects/*/index.html`；不能写 `/projects/*`，否则会连列表页 `/projects/` 一起匹配 |
| 部署走 CI                     | push `main` → `verify` → `deploy` 调 `edgeone pages deploy`；EdgeOne 侧不要额外开 Git 自动部署，否则绕过门禁                                  |
| 部署凭证必须存在              | `EDGEONE_API_TOKEN`（Secrets）与 `EDGEONE_PROJECT`（Variables）缺任一项时 `deploy` 直接失败并点名，不再静默跳过                               |

## 15. 当前状态与演进路线

- 已落地：`home`、`about`、`contribute`、`join`、`notice`、`feedback`、`leave`、`submit`、
  `skills`、`projects`、`monthly`、`contributors` 功能、全站布局与页头页脚、
  共享 UI 原语、站点配置、主题切换、类型检查。
- 已落地：首页与关于页 `/about/`、首版纸色/墨色视觉；全局颜色、字体、行高变量集中在
  `src/shared/styles/global.css`。页头页脚全站唯一：所有页面共用同一份 `SiteHeader` / `SiteFooter`，
  没有页面级形态开关；页头固定悬浮、不占文档流，内容区高度由 `global.css` 补回，
  只有带 `#hero` 的首页让它首屏隐藏、滚出 hero 后再出现。
- 已落地：首页与关于页共用的 `ExpWordmark` 动画字标与 `BackToTop` 已按复用规则移入 `shared/ui/`。
- 已落地：加入俱乐部页 `/join/` 使用全站页头与页脚，承接原来首页的「加入我们」区块：QQ 群、微信群、管理员个微与小红书官方账号
  的二维码集中在 `src/features/join/lib/channels.ts`，首页不再展示二维码；页脚与移动端「更多」抽屉的
  「加入俱乐部」入口都指向该页。
- 已落地：贡献者页 `/contribute/` 使用全站页头与页脚，沿用原加入页的邮件流程，提示词与邮件模板
  由 `siteConfig.contactEmail` 与 `siteConfig.subjectPrefix.join` 统一生成；页脚「参与」列的
  「加入维护组」与移动端「更多」抽屉指向该页。
- 已落地：公告页 `/notice/` 使用全站页头与页脚，公告内容集中在
  `src/features/notice/components/NoticePage.astro`；页脚提供「公告」入口，sitemap 与 `llms.txt` 同步收录。
- 已下线：成员分享页 `/shares/` 与分享投稿通道已整体移除（页面、`features/shares`、`kind: share`、
  `public/shares/` 扫描都不再存在）。羊毛、工具、别人的 PPT 一律并进 ima 知识库，
  链接填 `siteConfig.external.imaKnowledge`，站点不再单独成栏。
- 已落地：建议与反馈页 `/feedback/` 使用全站页头与页脚，正文为窄栏反馈表单；内容通过邮件客户端发送到
  `siteConfig.contactEmail`（主题前缀「建议与反馈」），页脚提供「建议与反馈」入口，`llms.txt` 与 sitemap 同步收录。
  它是用户动作页，不是 Skill。
- 已落地：退出维护组页 `/leave/` 使用全站页头与页脚，正文为只读说明：退出的是贡献者 / 维护者身份，
  数据只归档不删除；微信说一声，或按 `mailto` 发一封主题「退出申请」的邮件到 `siteConfig.contactEmail`。
  页脚与移动端「更多」不再放显眼入口，入口收敛到贡献者页的一句话；`llms.txt` 与 sitemap 仍收录该页。
- 已落地：推荐项目说明页 `/submit/` 是**纯静态**的：给 AI 的提示词（Skill 地址）与 `mailto` 入口，
  没有表单、没有上传、没有请求。文件要求与三步流程只写在 `aiexpclubskills` Skill 的分节
  `references/01-project.md` 里，页面不复述，避免两处口径各自漂移。成员按 Skill 生成页面文件夹（`index.html` + 素材）压成 zip 发到
  `agent@aiexpclub.com`；管理员跑 `npm run accept` 收进仓库，commit 后随构建上线。
  原先的投稿接口、账号体系、审核台、数据库与 Blob 存储已全部移除，站点回到零服务端。
- 已落地：Agent Skills 目录 `/skills/` 与 `src/content.config.ts` 的 `skills` 集合。只维护一个技能包
  `aiexpclubskills`（推荐成员项目 / 成为贡献者 / 建议与反馈 / 退出维护组），入口
  `src/features/skills/packages/aiexpclubskills/SKILL.md` 只做意图分流与共用底线，细节拆到同目录
  `references/*.md`（渐进披露）；自动生成目录页、极简 Skill 页面、原始 `SKILL.md`、分节原文
  `/skills/aiexpclubskills/references/<file>.md` 与 `/skills/index.json`；页面只展示标题、说明与提示词原文，
  反馈、退出、推荐项目、贡献者的人工入口放在页脚。
  站内只需要发一个链接 `https://www.aiexpclub.com/skills/aiexpclubskills/SKILL.md`，AI 打开后按用户意图读对应那一份分节。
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
- 首页已落地首屏双栏、三行「栏目介绍」与最近更新；细节调整改 `src/features/home/`，栏目数量与列表改
  `src/features/home/lib/content.ts`（站内栏目按 `site.ts` 的 `nav` 生成，站外入口「ima 知识库」在
  `EXTERNAL_SECTIONS` 里）。首屏两个按钮固定在 `HOME_HERO_COPY`：主按钮「加入俱乐部」指向 `/join/`，
  次按钮「EEEEE」指向 `/eeeee/`（最后一个 E 用品牌强调色，模板里拆分渲染）；Hero 右侧索引只列
  站内栏目与公告，不列站外入口、Skills 与这两个按钮的落点。
  关于页细节调整改 `src/features/about/`；加入俱乐部页改
  `src/features/join/`；贡献者页改 `src/features/contribute/`；公告内容调整改 `src/features/notice/`；反馈页改 `src/features/feedback/`；
  退出页改 `src/features/leave/`；提交项目页改 `src/features/submit/`；
  Agent Skill 内容改 `src/features/skills/packages/<name>/SKILL.md`；
  目录/详情视图、查询与 JSON 清单改 `src/features/skills/components/` 与 `lib/`。
- 主导航已统一为「社群月报 / 成员项目」，关于页入口在页脚；模型年鉴与 ima 知识库都已从主导航下线，
  详情先留在 `src/features/home/lib/content.ts`，恢复时把对应路径加回 `site.ts` 的 `nav` 即可（序号按导航顺序自动生成）。
  知识库不自建页面：首页「栏目介绍」最后一行是站外入口，链接填在 `siteConfig.external.imaKnowledge`（ima 知识库），
  留空时该行渲染为不可点击的「链接待补」；Hero 右侧索引不列站外入口。
  Skills 同样不暴露入口：`/skills/` 与 `/skills/<name>/SKILL.md` 页面仍在、构建照常、sitemap 与 `/llms.txt` 仍收录，
  但主导航、页头 tab、页脚、移动端 Tab 与首页「栏目介绍」里都没有链接，只能凭地址直接访问。
  `monthly`（社群月报）已上线：`src/features/monthly/` 承载页面，路由是 `src/pages/monthly.astro`；
  期目不写死在代码里，`lib/monthly.ts` 在渲染时扫 `public/monthly/*.html`，读每个文件头部的
  `<script type="application/json" id="aiexpclub-post">` 元数据（规范在 `src/shared/content/meta.ts`），
  不合格的文件跳过并告警。`public/` 下的文件不参与 Vite 模块图，
  新增一期后需要重启 dev 或重新构建才会出现在列表里。
  订阅走 `lib/feed.ts` 生成 RSS 2.0：路由 `src/pages/monthly/feed.xml.ts` → `/monthly/feed.xml`，
  与列表同一份扫描数据，最多最近 20 期，每条只输出标题、`<dc:creator>`、摘要与原文链接（不输出全文）；
  `/monthly/` 相关页面的 `<head>` 会自动带上 `rel="alternate" type="application/rss+xml"`（见 `Seo.astro`），
  页脚「更多」与 `/llms.txt` 也有入口。
  `contributors`（贡献者）已上线：`src/features/contributors/` 承载页面，路由是 `src/pages/contributors.astro`，
  页脚「更多」列入口。页面只渲染圆形头像与昵称，不做统计；名单不手工维护，构建时从已发布的月报与成员项目
  元数据里汇总 `author` / `avatar`，按署名去重（见 `lib/contributors.ts`），`avatar` 留空时由 `monogram()`
  取昵称首字画圆圈占位。每个人还可以带 `url`（他自己的网站，`http(s)` 完整地址）与 `role`（一行职责，
  例如「网站运维」），有 `url` 时整张卡片（头像 + 昵称）都是一个站外链接（新开标签页 + `noopener`，
  热区铺满卡片，点头像也算）。头像默认是**方形**（72px，`object-fit: contain` 整张图完整放进框里，不裁人脸），
  四角用 `corner-shape: squircle` 做 G2 连续曲率圆角；想用圆形的写 `"shape": "circle"`。贡献者的 `url` 来自投稿
  元数据的 `homepage`，同样按署名去重时取第一个给出来的。所有卡片共用 `components/PersonCard.astro`。
  页面分两组：**维护组**是身份，手写在 `data/maintainers.json`
  （`getMaintainers()` 读取，`name` 必填，`avatar` / `role` / `url` 可选；写坏了只在日志里警告并跳过，
  不影响构建），加人加一行、改人不碰模板；名单为空时这一组不渲染，页面与只有贡献者时完全一致。
  **贡献者**是产出，即上面那份构建期汇总的名单。成员项目页面 `/projects/` 已上线（`src/features/projects/`），
  列表与详情都来自 `public/projects/<slug>/index.html` 的元数据；Skills 目录已上线。
- 后续候选功能（各自一个独立 feature，互不依赖）：`projects` 成员项目、`knowledge` 知识库、
  `yearbook` 模型年鉴，以及活动、文章、成员、招新等。每个功能上线时按第 11 节执行。
