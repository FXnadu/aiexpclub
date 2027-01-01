# AIExpClub（AI 探索俱乐部）

基于 [Astro](https://docs.astro.build) 7 与 [Tailwind CSS](https://tailwindcss.com/docs) 4 的 AI 探索俱乐部网站。

- 架构规范：[docs/architecture.md](docs/architecture.md)（分层规则、目录约定、新增/删除功能步骤、质量门禁）
- 内容数据规范：[docs/content-data.md](docs/content-data.md)（文案与列表放哪、块结构、`check:content` 检查与例外写法）
- SEO / GEO 规范：[docs/seo-geo.md](docs/seo-geo.md)（元信息、JSON-LD、robots、llms.txt、内容与上线指南）
- 投稿链路：[docs/submission-pipeline.md](docs/submission-pipeline.md)（收稿 API、身份令牌、Blob 直传、审核与发布）
- 部署手册：[docs/deploy.md](docs/deploy.md)（上线前查缺、EdgeOne 项目与域名、环境变量、验收与回滚）

## 技术栈

- Astro 7（静态站点优先，按需加载交互）
- Tailwind CSS 4（通过 `@tailwindcss/vite` 接入，无需 `tailwind.config.js`）
- TypeScript 6（strict）+ `@astrojs/check` 类型检查
- Prettier + `prettier-plugin-astro` 统一格式
- Fontsource 自托管 Inter / IBM Plex Mono / M PLUS Rounded 1c；中文回退到系统无衬线字体，不依赖 Google Fonts 外链
- `@astrojs/sitemap` + 自研 SEO / GEO 模块（meta、JSON-LD、robots.txt、llms.txt、Web App Manifest）
- 自研零额外依赖的架构边界检查脚本 + `node:test` 护栏测试；`sharp` 用于生成品牌与分享图

## 环境要求

- Node.js `>=22.23.4`

## 常用命令

```bash
npm install              # 安装依赖
npm run dev              # 启动开发服务器，默认 http://localhost:4321
npm run check            # 全套门禁：架构 + 格式 + 护栏测试 + 类型检查
npm run build            # 生产构建：prebuild 架构检查 → 构建 → postbuild SEO 输出校验
npm run preview          # 本地预览构建结果

npm run check:arch       # 只跑架构边界检查
npm run check:content    # 只跑内容检查（组件里写死长文案 / 手抄列表 → 报错）
npm run check:types      # 只跑 astro check
npm run check:seo        # 校验 dist 中的 SEO / GEO 产物（需先 npm run build）
npm run format           # Prettier 自动格式化
npm run format:check     # Prettier 只检查
npm test                 # 运行架构检查器的测试
npm run assets:generate  # 由 public/logo.svg 重新生成 favicon、图标、logo PNG 与默认分享图
npm run api:dev          # 本地跑投稿 API（需 .env.local 与 LOCAL_BLOB_DIR，见 docs/submission-pipeline.md）
npm run hooks:install    # 重新设置 Git 提交前钩子（core.hooksPath=.githooks）
```

指定端口：`npm run dev -- --port 4322`。

## 目录结构（精简）

```text
.
├── .github/workflows/ci.yml       # CI：check + build，失败即红灯；main 上通过后部署
├── .githooks/pre-commit           # 提交前门禁（已通过 hooks:install 启用）
├── docs/
│   ├── architecture.md            # 架构规范（必读）
│   ├── seo-geo.md                 # SEO / GEO 规范与内容指南
│   ├── submission-pipeline.md     # 投稿链路：接口表、凭证、上线步骤
│   └── deploy.md                  # 部署手册：查缺、项目与域名、环境变量、验收
├── cloud-functions/               # EdgeOne Pages 的 Node Functions（服务端接口）
│   ├── api/[[default]].js         # /api/* 全部接口
│   └── _lib/                      # env / http / pg / blob / token / mail / github
├── db/migrations/0001_init.sql    # Postgres 建表（幂等，部署时自动执行）
├── edgeone.json                   # 构建、函数、响应头、数据库迁移配置
├── public/
│   ├── logo.svg                   # 官方 logo（图标、PNG logo 与分享图的生成来源）
│   ├── favicon.svg
│   ├── brand/logo.png             # JSON-LD Organization logo
│   ├── icons/                     # 32 / 192 / 512 / maskable / apple-touch 图标
│   └── og/og-default.png          # 1200×630 默认分享图
├── scripts/
│   ├── check-architecture.mjs     # 架构边界检查器
│   ├── check-architecture.test.mjs
│   ├── check-seo-output.mjs       # 构建后 SEO / GEO 输出校验
│   └── generate-brand-assets.mjs  # 品牌与分享图生成脚本
├── src/
│   ├── features/                  # 业务功能，一个功能一个目录
│   │   ├── about/                 # 关于页：主视觉动态释义、介绍正文
│   │   │   ├── components/
│   │   │   └── index.ts
│   │   ├── contribute/            # 贡献者页：提示词、邮件模板与 mailto
│   │   │   ├── components/ContributePage.astro
│   │   │   └── index.ts
│   │   ├── feedback/              # 问题反馈页：用户自己填写的表单与 mailto 提交
│   │   │   ├── components/
│   │   │   └── index.ts
│   │   ├── home/                  # 首页：首屏、四入口、最近更新
│   │   │   ├── components/
│   │   │   ├── lib/content.ts     # 栏目详情与最近更新数据
│   │   │   └── index.ts
│   │   ├── join/                  # 加入俱乐部页：QQ 群、微信群与管理员个微三个扫码入口
│   │   │   ├── components/JoinPage.astro
│   │   │   ├── lib/channels.ts    # 三个入口的二维码、群号与备注
│   │   │   └── index.ts
│   │   ├── leave/                 # 退出维护组页：退出说明与 mailto 入口
│   │   │   ├── components/LeavePage.astro
│   │   │   └── index.ts
│   │   ├── notice/                # 公告页：按日期排列的俱乐部公告
│   │   │   ├── components/NoticePage.astro
│   │   │   └── index.ts
│   │   ├── shares/                # 成员分享：羊毛 / 工具 / PPT / HTML 清单与轻量提交
│   │   │   ├── components/SharesPage.astro
│   │   │   ├── components/ShareSubmitPage.astro  # 提交分享页：三行模板与 mailto
│   │   │   ├── lib/shares.ts      # 分享条目数据
│   │   │   └── index.ts
│   │   ├── skills/                # Agent Skills：技能包、目录/极简 Skill 页面与机器可读目录
│   │   │   ├── components/        # SkillsPage、SkillDetailPage
│   │   │   ├── lib/               # 查询、路径、manifest、JSON-LD
│   │   │   ├── packages/          # <name>/SKILL.md：每个 Skill 一个技能包
│   │   │   ├── schema.ts          # SKILL.md frontmatter 校验
│   │   │   └── index.ts
│   │   ├── submit/                # 投稿页：选 HTML → 浏览器预检 → 直传 → 审核队列
│   │   │   ├── components/SubmitPage.astro
│   │   │   └── index.ts
│   │   ├── submissions/           # 我的投稿：状态、驳回理由、隔离预览
│   │   │   ├── components/SubmissionsPage.astro
│   │   │   └── index.ts
│   │   ├── review/                # 审核台：队列、元数据、发布/驳回
│   │   │   ├── components/ReviewPage.astro
│   │   │   └── index.ts
│   ├── layouts/                   # 全站外壳：BaseLayout / SiteHeader / SiteFooter / MobileAppBar / MobileTabBar
│   ├── pages/                     # 路由层 + 生成型端点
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
│   │   ├── skills/
│   │   │   ├── index.astro        # Skills 目录（/skills/）
│   │   │   ├── index.json.ts      # 机器可读目录（/skills/index.json）
│   │   │   └── [slug]/
│   │   │       ├── index.astro    # Skill 详情（/skills/<name>/）
│   │   │       └── SKILL.md.ts    # 原始技能包（/skills/<name>/SKILL.md）
│   │   ├── 404.astro              # noindex 错误页
│   │   ├── robots.txt.ts          # /robots.txt
│   │   ├── llms.txt.ts            # /llms.txt（面向 AI 引擎）
│   │   ├── site.webmanifest.ts    # /site.webmanifest（PWA 安装信息与快捷方式）
│   │   └── sw.js.ts               # /sw.js（构建期生成 Service Worker 离线缓存脚本）
│   ├── shared/                    # 与业务无关的基础层
│   │   ├── config/site.ts         # 品牌、站点 URL、默认标题/描述、导航
│   │   ├── config/seo.ts          # 分享图、logo、AI 爬虫策略、llms.txt 内容
│   │   ├── config/exp-words.ts    # Exp 五重释义（首页与关于页共用）
│   │   ├── lib/theme.ts           # 主题常量
│   │   ├── seo/                   # Seo.astro / 元信息 / JSON-LD / robots / llms 生成器
│   │   ├── styles/global.css      # Tailwind 入口与设计变量
│   │   └── ui/                    # Button / Container / ThemeToggle / ExpWordmark / BackToTop / AppIcon
│   └── content.config.ts          # 内容集合注册表：skills 集合
├── astro.config.mjs               # site、sitemap、trailingSlash、Tailwind 配置
├── prettier.config.mjs            # 格式配置
├── tsconfig.json                  # 严格模式 + @/* 路径别名
└── package.json
```

## SEO / GEO 已提供什么

- **页面 meta**：每个页面经 `BaseLayout` 自动获得唯一的 title、description、canonical、robots、
  Open Graph、Twitter Card、theme-color、图标与 manifest；页面只需传 `title`、`description` 等 props。
- **结构化数据**：每页输出 Organization + WebSite + WebPage 的 JSON-LD `@graph`，
  支持面包屑、FAQ、文章时间与功能自定义节点；品牌实体名为「AIExpClub」，别名包含「AI探索俱乐部 / AI Exp Club」。
- **抓取与发现**：`/robots.txt`（显式声明 AI 爬虫策略）、`/sitemap-index.xml`、`/llms.txt`。
- **品牌资产**：由官方 `public/logo.svg` 生成 favicon、Manifest 图标、PNG logo 与 1200×630 默认分享图；
  页头使用随主题反色的内联品牌字标，保证在纸色/深色背景上清晰可读。
- **自动校验**：`npm run build` 的 `postbuild` 会检查真实产物中的 canonical、OG、JSON-LD、sitemap 一致性、
  404 noindex、robots/llms/manifest 与图片尺寸，任何一项不合格都会让构建失败。
- 站点唯一地址为 `https://aiexpclub.com`（在 `src/shared/config/site.ts` 修改）。

完整配置方式、页面用法、JSON-LD 规则、AI 爬虫策略与内容写作指南见
[docs/seo-geo.md](docs/seo-geo.md)。

## 规范如何被强制执行

1. **编辑时**：TypeScript strict 与 `astro check` 标出类型、组件属性和模板错误。
2. **命令**：`npm run check` 是全套门禁；失败即返回非零退出码。
3. **启动 / 构建**：`predev` / `prebuild` 自动运行架构检查；`postbuild` 自动运行 SEO 输出校验，
   违规或不合格都会让命令失败。
4. **提交时**：Git 仓库已初始化并设置 `core.hooksPath=.githooks`，每次提交前自动执行 `npm run check`。
5. **远程 CI**：[.github/workflows/ci.yml](.github/workflows/ci.yml) 在 push / PR 时运行
   `npm run check` 与 `npm run build`；在 GitHub 开启分支保护后，失败将禁止合并。

检查器会解析 `.astro` 的 frontmatter、`<script>` 和 TS/JS 中的静态导入、再导出、动态 `import()`；
规则清单、违规后的处理方式与自检清单见
[architecture.md 第 13 节](docs/architecture.md#13-质量门禁与自动化约束)。

## 常见修改入口

| 想改什么                                         | 去哪里                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| 首页布局与组件                                   | `src/features/home/components/`                                  |
| 首页栏目数量、描述与最近更新                     | `src/features/home/lib/content.ts`                               |
| 关于页文案                                       | `src/features/about/`                                            |
| 加入俱乐部页的三个二维码入口                     | `src/features/join/lib/channels.ts`                              |
| 贡献者页文案、复制提示词、邮件模板               | `src/features/contribute/components/ContributePage.astro`        |
| 公告条目                                         | `src/features/notice/data/notices.json`                          |
| 公告页标题、空态与版式                           | `src/features/notice/lib/copy.ts`、`components/NoticePage.astro` |
| 成员分享条目与版式                               | `src/features/shares/lib/shares.ts`                              |
| 提交分享页的三行模板与邮件入口                   | `src/features/shares/components/ShareSubmitPage.astro`           |
| Agent Skill 的名称、说明、步骤与顺序             | `src/features/skills/packages/<name>/SKILL.md`                   |
| Skills frontmatter 字段与校验规则                | `src/features/skills/schema.ts`                                  |
| Skills 目录页与极简 Skill 页面版式               | `src/features/skills/components/`                                |
| Skills 机器可读目录（index.json）                | `src/features/skills/lib/skills-manifest.ts`                     |
| 问题反馈表单、邮件主题与样式                     | `src/features/feedback/components/FeedbackPage.astro`            |
| 退出维护组说明页文案与邮件入口                   | `src/features/leave/components/LeavePage.astro`                  |
| 投稿页（预检、身份面板、提交状态）               | `src/features/submit/components/SubmitPage.astro`                |
| 我的投稿清单 / 审核台                            | `src/features/submissions/`、`src/features/review/`              |
| 投稿接口与浏览器端请求封装                       | `cloud-functions/api/`、`src/shared/lib/submit-api.ts`           |
| 月报元数据规则（三处共用）                       | `src/shared/content/meta.ts`                                     |
| 首页/关于页共用的 Exp 旋转释义                   | `src/shared/config/exp-words.ts`                                 |
| 品牌名、站点域名、默认标题/描述                  | `src/shared/config/site.ts`                                      |
| 默认分享图、社交账号、AI 爬虫策略、llms.txt 内容 | `src/shared/config/seo.ts`                                       |
| 页面 title / description / 分享图 / noindex      | 页面里的 `<BaseLayout ... />` props                              |
| 全站样式变量（字体、颜色）                       | `src/shared/styles/global.css`                                   |
| 通用按钮、容器、主题切换、Exp 字标、回到顶部     | `src/shared/ui/`                                                 |
| 移动端 App 顶栏、底部 Tab 与「更多」抽屉         | `src/layouts/MobileAppBar.astro`、`MobileTabBar.astro`           |
| 移动端 Tab / 更多菜单入口                        | `src/shared/config/mobile-nav.ts`                                |
| PWA 安装信息、快捷方式与离线缓存                 | `site.webmanifest.ts`、`src/pages/sw.js.ts`                      |
| 新增页面路由                                     | `src/pages/`，展示内容放进 `src/features/<功能>/`                |
| 更换 logo 后重新生成图标与分享图                 | 替换 `public/logo.svg` 后运行 `npm run assets:generate`          |
| 调整架构规则                                     | `docs/architecture.md`、检查器、测试三处同步修改                 |
| SEO / GEO 细节                                   | [docs/seo-geo.md](docs/seo-geo.md)                               |

## 投稿链路

成员投稿不再靠邮件附件：文件走 HTTP 上传（大文件走 Blob 预签名直传），邮件只负责发激活链接、
回执和发布通知。身份用签名令牌而不是发件人地址，元数据在上传时就校验并当场回执到具体字段，
审核通过后由服务端提交一次 commit，经 CI 门禁后自动部署。

- 接口与环境变量清单：[docs/submission-pipeline.md](docs/submission-pipeline.md)
- 前端三页：`/submit/`（选文件 → 浏览器里预检 → 提交）、`/submissions/`（我的清单）、`/admin/`（审核台）
- 没有邮箱服务商也能跑：激活与登录链接会进 `mail_outbox`，管理员在 `/admin/` 的「待发邮件」里
  复制链接人工发出去；接上发信机后这一步可以省掉
- 元数据规则的唯一来源：`src/shared/content/meta.ts`（构建期扫描、上传接口、浏览器预检共用）
- 浏览器端 API 客户端：`src/shared/lib/submit-api.ts`
- 服务端代码：`cloud-functions/`（EdgeOne Pages 的 Node Functions），表结构在 `db/migrations/0001_init.sql`
- 部署配置：`edgeone.json`（函数、CSP 响应头、数据库迁移）；`main` 上的 push 由 CI 门禁通过后部署
- 尚未做完：接真实凭证（PgSQL / EdgeOne 项目 / GitHub PAT / 邮箱服务商），
  成员项目与分享通道（目前 `kind` 只接受 `monthly`）；上线动作见 [docs/deploy.md](docs/deploy.md)

## 当前状态

- 已建立「功能模块 + 共享层 + 轻量路由」的项目骨架，首页已迁移到 `features/home`。
- 首页已上线：首屏左文右索引与 Exp 五重释义、一行一个的「栏目介绍」与最近更新；首页页头在首屏隐藏，
  滚出首屏后固定出现，页脚使用栏目导航与底部蓝色渐变。栏目介绍含五项：社群月报、成员项目、成员分享、Skills，以及站外入口知识库
  （托管在 ima 知识库，链接填 `siteConfig.external.imaKnowledge`，站点不自建页面）。
- 加入俱乐部页已上线 `/join/`，承接原来首页的「加入我们」区块：QQ 群、微信群与个人微信三个二维码从首页抽出、
  单独成页，展示用的是 `public/group/qr-*.jpg`（由群图裁成的方形码，带安静边缘），原始海报仍留在同一目录。
  微信群二维码 7 天有效，换码时替换 `qr-wechat-group.jpg` 即可；群号、备注与图片地址都在
  `src/features/join/lib/channels.ts` 的 `CHANNELS` 里。
- 关于页已上线 `/about/`：包含 Exp 五重释义的首屏动画、连续介绍正文与停靠在页脚上方的回到顶部按钮；
  页头、页脚、共享按钮和主题变量已统一为暖纸色、墨色文字、细线框与蓝绿点缀的视觉，并保留深浅色切换。
- 贡献者页已上线 `/contribute/`：邮件流程（全站唯一收件地址 `hi@aiexpclub.com`，主题前缀「加入申请」），
  支持复制给 AI 的提示词、预填主题与正文的 `mailto` 链接，以及非安全上下文下的复制兜底；
  页脚「参与」列与移动端「更多」抽屉都提供「加入维护组」入口，对应技能包是
  `src/features/skills/packages/contribute/SKILL.md`。
- 字体已改为 Fontsource 自托管，页面不再请求 Google Fonts；中文使用系统字体栈，有利于首屏速度与国内访问。
- 成员分享页已上线 `/shares/`：羊毛、好用的工具、别人做的 PPT 与成员自己做的 HTML，条目写在
  `src/features/shares/lib/shares.ts`（HTML 文件放 `public/shares/`，`href` 也可直接指向站外链接）；
  目前清单为空，页面显示空状态与「上传我的分享」入口，投稿走 `/shares/submit/` 的提交分享流程
  （三行模板：标题 / 一个 HTML（链接或附件）/ 分享人；主题前缀「成员分享」，收件 `hi@aiexpclub.com`），
  与 `/submit/` 的投稿分开。
  该栏目已在主导航、首页站点索引与「栏目介绍」、页脚「栏目」列同时出现。
- 公告页已上线 `/notice/`：使用全站页头与页脚，正文为窄栏公告列表，条目写在
  `src/features/notice/data/notices.json`（标题与空态在 `lib/copy.ts`）；目前公告已清空，
  页面显示空态文案。页脚提供「公告」入口，sitemap、`llms.txt` 与 SEO 输出校验已同步包含该页。
- Agent Skills 目录已上线 `/skills/`：每个 Skill 是一份位于
  `src/features/skills/packages/<name>/SKILL.md` 的独立技能包，通过 `src/content.config.ts` 的
  `skills` 集合加载；当前收录 `aiexpclub-submit-project`、`aiexpclub-monthly-report`、`contribute`、
  `submit-feedback`、`leave` 五个 Skill。
- Skill 只需要标准 frontmatter 的 `name`、`description` 和提示词正文；`metadata` 整块可选。
  `aiexpclub-submit-project` 生成单文件 HTML 作品介绍页，并在用户确认后引导发送到
  `hi@aiexpclub.com`（项目通道尚未开放直传）；`aiexpclub-monthly-report` 规定社群月报 / 周报 / 日报 HTML 的
  必要元数据与版式，并给出 `sign → PUT → complete` 的提交接口，成员用投稿密钥就能交稿。
- 每个 Skill 自动生成三类入口：简洁的 Skill 页面 `/skills/<name>/`、保留 frontmatter 的原始技能包
  `/skills/<name>/SKILL.md`，以及机器可读总目录 `/skills/index.json`。Skill 页面只展示名称、说明与提示词原文，
  把网址发给 AI 让它打开即可使用；反馈页 `/feedback/`、退出说明页 `/leave/` 等人工入口只放在页脚。
- 问题反馈页 `/feedback/` 与退出维护组页 `/leave/` 保持独立：反馈页是用户自己填写并发送邮件的动作页，
  退出页是只读的说明页，两者都不放在 `/skills/` 下，也不计入 Skill 数量。
- 投稿页 `/submit/` 已上线：选一个 HTML 就能交，浏览器里先用 `validateMonthlyDocument`（与构建期、
  服务端同一份规则）预检，通过后 `sign → 直传 Blob → complete` 进审核队列；身份只要邮箱
  （登记 → 激活链接 → 长期投稿密钥 `mk_…`）。配套 `/submissions/`（我的清单）与 `/admin/`（审核台），
  详见 [docs/submission-pipeline.md](docs/submission-pipeline.md)。
- 已落地自动化约束：架构检查脚本、13 项护栏测试、Prettier 格式检查、CI 工作流与提交前钩子。
- 已落地 SEO / GEO 模块与构建后 SEO 输出校验。
- 移动端（≤767px）已切换为独立 App 式体验：顶部 App Bar、底部 5 个 Tab（中央「提交」主操作）、「更多」底部抽屉、
  卡片式首页 / 列表页 / 表单页，以及刘海与底部安全区适配；桌面端继续使用原页头与页脚。
- PWA 已补齐 `standalone` 安装模式、主屏快捷方式、「添加到主屏幕」入口与 Service Worker：
  HTML 走网络优先、静态资源走缓存优先，离线时回退到已缓存的页面。
- 导航已统一为「社群月报 / 成员项目 / Skills」，关于页入口保留在页脚；模型年鉴与知识库都已从主导航下线
  （详情仍保留在 `src/features/home/lib/content.ts`，恢复时把导航项加回 `src/shared/config/site.ts`）。
- 「社群月报」`/monthly/` 已上线：每月把群里的讨论、经验与踩坑合订成一篇，攒够就发。
  每期是一个自行上传的单文件 HTML，放 `public/monthly/`；`src/features/monthly/lib/monthly.ts` 在渲染时扫这个
  目录、读文件头部的 `<script type="application/json" id="aiexpclub-monthly">` 元数据，据此生成列表
  （字段规范见 Skill `aiexpclub-monthly-report`）。目录为空时页面显示「第一期正在整理，攒够一个月就发」。
  元数据缺字段或 JSON 写坏的文件会被跳过并在构建日志里打警告，不会让构建失败。
  同一份扫描结果还生成了 RSS 订阅：`/monthly/feed.xml`（最多最近 20 期，只带摘要与原文链接），
  `/monthly/` 页面的 `<head>` 带 `rel="alternate"` 自动发现，页脚「更多」列也有一行 `RSS 订阅`。
- 「贡献者」`/contributors/` 已上线：只有圆形头像与昵称，左对齐排成网格，页脚「更多」列有入口。
  名单在 `src/features/contributors/lib/contributors.ts` 里手写（`{ name, avatar? }`），
  没给头像时用昵称首字画一个圆圈（`monogram()`），有头像就指向 `public/avatars/` 下的方图。
  收录只写本人同意公开的昵称与头像，不写真名、公司与微信号。
- 成员项目页面尚未实现，首页与页头会先链接到 `/projects/`，对应页面接入后即可直达；
  Skills 目录、四个 Skill 页面与原始技能包已可直接访问。
- 关于页内容可在 `src/features/about/` 内继续调整；首页栏目数量与最近更新在
  `src/features/home/lib/content.ts` 中维护。
- 成员项目、模型年鉴、文章详情、活动、成员、招新等功能尚未实现；后续内容型功能上线时，按架构文档在
  `src/content.config.ts` 扩展内容集合，同时按 SEO 文档为详情页接入 `Article` / `Event` 结构化数据与分享图。
- 官方社交主页、X/Twitter 账号与分析工具尚未配置；首次部署后在 Google Search Console、
  Bing Webmaster Tools（以及面向中国大陆的百度搜索资源平台）提交 sitemap。
