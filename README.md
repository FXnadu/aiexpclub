# AIExpClub（AI 探索俱乐部）

基于 [Astro](https://docs.astro.build) 7 与 [Tailwind CSS](https://tailwindcss.com/docs) 4 的 AI 探索俱乐部网站。

- 架构规范：[docs/architecture.md](docs/architecture.md)（分层规则、目录约定、新增/删除功能步骤、质量门禁）
- 内容数据规范：[docs/content-data.md](docs/content-data.md)（文案与列表放哪、块结构、`check:content` 检查与例外写法）
- SEO / GEO 规范：[docs/seo-geo.md](docs/seo-geo.md)（元信息、JSON-LD、robots、llms.txt、内容与上线指南）
- 内容上线流程：[docs/submission-pipeline.md](docs/submission-pipeline.md)（邮件收稿 → `npm run accept` → commit → CI）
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
npm run accept -- <zip>  # 收稿：解包、校验元数据、整个文件夹落到 public/projects/（见 docs/submission-pipeline.md）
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
│   ├── submission-pipeline.md     # 内容上线流程：收稿命令、发布路径、CSP
│   └── deploy.md                  # 部署手册：查缺、项目与域名、邮箱、验收
├── edgeone.json                   # 构建与响应头（发布页 CSP）配置
├── public/
│   ├── logo.svg                   # 官方 logo（图标、PNG logo 与分享图的生成来源）
│   ├── favicon.svg
│   ├── brand/logo.png             # JSON-LD Organization logo
│   ├── icons/                     # 32 / 192 / 512 / maskable / apple-touch 图标
│   └── og/og-default.png          # 1200×630 默认分享图
├── scripts/
│   ├── accept.mjs                 # 收稿：解包 zip → 校验元数据与素材 → 落到 public/ 对应目录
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
│   │   ├── feedback/              # 建议与反馈页：用户自己填写的表单与 mailto 提交
│   │   │   ├── components/
│   │   │   └── index.ts
│   │   ├── home/                  # 首页：首屏、四入口、最近更新
│   │   │   ├── components/
│   │   │   ├── lib/content.ts     # 栏目详情与最近更新数据
│   │   │   └── index.ts
│   │   ├── join/                  # 加入俱乐部页：QQ 群、微信群、管理员个微与小红书官方账号扫码入口
│   │   │   ├── components/JoinPage.astro
│   │   │   ├── lib/channels.ts    # 各入口的二维码、群号与备注
│   │   │   └── index.ts
│   │   ├── leave/                 # 退出维护组页：退出说明与 mailto 入口
│   │   │   ├── components/LeavePage.astro
│   │   │   └── index.ts
│   │   ├── notice/                # 公告页：按日期排列的俱乐部公告
│   │   │   ├── components/NoticePage.astro
│   │   │   └── index.ts
│   │   ├── skills/                # Agent Skills：技能包、目录/极简 Skill 页面与机器可读目录
│   │   │   ├── components/        # SkillsPage、SkillDetailPage
│   │   │   ├── lib/               # 查询、路径、manifest、JSON-LD
│   │   │   ├── packages/          # <name>/SKILL.md 入口 + <name>/references/*.md 分节原文
│   │   │   ├── schema.ts          # SKILL.md frontmatter 校验
│   │   │   └── index.ts
│   │   ├── submit/                # 推荐项目说明页：纯静态流程说明与邮件入口
│   │   │   ├── components/SubmitPage.astro
│   │   │   ├── lib/copy.ts        # 说明文案
│   │   │   └── index.ts
│   ├── layouts/                   # 全站外壳：BaseLayout / SiteHeader / SiteFooter / MobileAppBar / MobileTabBar
│   ├── pages/                     # 路由层 + 生成型端点
│   │   ├── index.astro
│   │   ├── about.astro            # 关于页（/about/）
│   │   ├── contribute.astro       # 贡献者页（/contribute/）
│   │   ├── feedback.astro         # 建议与反馈页（/feedback/）
│   │   ├── join.astro             # 加入俱乐部页（/join/）
│   │   ├── leave.astro            # 退出维护组页（/leave/）
│   │   ├── notice.astro           # 公告页（/notice/）
│   │   ├── submit.astro           # 推荐项目说明页（/submit/，纯静态）
│   │   ├── skills/
│   │   │   ├── index.astro        # Skills 目录（/skills/）
│   │   │   ├── index.json.ts      # 机器可读目录（/skills/index.json）
│   │   │   └── [slug]/
│   │   │       ├── index.astro    # Skill 详情（/skills/<name>/）
│   │   │       ├── SKILL.md.ts    # 原始技能包（/skills/<name>/SKILL.md）
│   │   │       └── references/
│   │   │           └── [file].md.ts  # 分节原文（/skills/<name>/references/<file>.md）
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
- 站点唯一地址为 `https://www.aiexpclub.com`（在 `src/shared/config/site.ts` 修改）。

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
| 成员内容（羊毛、工具等）的知识库入口             | `src/shared/config/site.ts` 的 `external.imaKnowledge`           |
| Agent Skill 的名称、说明、步骤与顺序             | `src/features/skills/packages/<name>/SKILL.md`                   |
| Skills frontmatter 字段与校验规则                | `src/features/skills/schema.ts`                                  |
| Skills 目录页与极简 Skill 页面版式               | `src/features/skills/components/`                                |
| Skills 机器可读目录（index.json）                | `src/features/skills/lib/skills-manifest.ts`                     |
| 建议与反馈表单、邮件主题与样式                   | `src/features/feedback/components/FeedbackPage.astro`            |
| 退出维护组说明页文案与邮件入口                   | `src/features/leave/components/LeavePage.astro`                  |
| 推荐项目页的流程文案与邮件入口                   | `src/features/submit/lib/copy.ts`、`components/SubmitPage.astro` |
| 收稿命令（落点、覆盖保护、体积上限）             | `scripts/accept.mjs`                                             |
| 元数据规则（构建期扫描与收稿共用）               | `src/shared/content/meta.ts`                                     |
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

## 内容怎么进站

站点是纯静态的：没有账号、没有上传接口、没有审核后台、没有数据库。内容进站只有一条路——

1. 成员按 `aiexpclubskills` Skill（第一节「推荐成员项目」）生成一个**页面文件夹**（`index.html` + `assets/`，素材用相对路径，不引外链），
   压成 zip 发到 `agent@aiexpclub.com`，主题「成员项目｜项目名」；
2. 管理员在本地跑 `npm run accept -- <zip>`：解包、跑 `validatePostDocument` 校验元数据、核对素材是否齐全，按 `kind` 落到
   `public/projects/<slug>/`（整个文件夹），同名已存在则拒绝（`--force` 才覆盖）；
3. `git add` + commit + push，CI 过门禁后部署，构建期扫描目录生成列表。

- 收稿命令与落点：[docs/submission-pipeline.md](docs/submission-pipeline.md)
- 页面：`/submit/` 只是说明页（给 AI 的提示词 + 邮件按钮），没有任何表单或请求
- 元数据规则的唯一来源：`src/shared/content/meta.ts`（构建期扫描与收稿命令共用）
- 发布页的安全头：`edgeone.json` 的 `headers` 给 `/projects/*/index.html` 加 CSP `sandbox`
- 线上部署：`main` 上的 push 由 CI 门禁通过后部署，凭证是 Secrets 里的 `EDGEONE_API_TOKEN` 与
  Variables 里的 `EDGEONE_PROJECT`；两项缺任一项时部署作业直接失败并点名（**当前这两个值都还取不到**，
  见 [docs/deploy.md](docs/deploy.md) 第 6 节）
- 收回内容：`git revert` 对应 commit，CI 重新部署即恢复

成员分享（羊毛、工具、别人的 PPT）不再单独成栏，统一收在 ima 知识库，入口链接填
`siteConfig.external.imaKnowledge`；留空时首页仍保留这一行，但渲染成不可点击的「链接待补」。

## 当前状态

- 已建立「功能模块 + 共享层 + 轻量路由」的项目骨架，首页已迁移到 `features/home`。
- 首页已上线：首屏左文右索引与 Exp 五重释义、一行一个的「栏目介绍」与最近更新；页头页脚全站只有一份，
  所有页面长得一样（页脚统一为栏目导航 + 底部蓝色渐变），只有首页因为带 `#hero`，页头在首屏隐藏、
  滚出首屏后才出现。栏目介绍含三项：社群月报、成员项目，
  以及站外入口 ima 知识库（托管在 ima，链接填 `siteConfig.external.imaKnowledge`，站点不自建页面）。
- 加入俱乐部页已上线 `/join/`，承接原来首页的「加入我们」区块：QQ 群、微信群、个人微信与小红书官方账号的二维码从首页抽出、
  单独成页，展示用的是 `public/group/qr-*.jpg`（由群图裁成的方形码，带安静边缘），原始海报仍留在同一目录。
  微信群二维码 7 天有效，换码时替换 `qr-wechat-group.jpg` 即可；群号、备注与图片地址都在
  `src/features/join/lib/channels.ts` 的 `CHANNELS` 里。
- 关于页已上线 `/about/`：页头是一行报头（Exp 五重释义字标 + 加入按钮），正文讲这里放什么、怎么参与、
  边界与统一收件地址，右侧 5 个 E 的环形图示在长文里跟随滚动；5E 的逐条解释仍在 `/eeeee/`，
  首页那块只有摘要，不跟着变长。
  页头、页脚、共享按钮和主题变量已统一为暖纸色、墨色文字、细线框与蓝绿点缀的视觉，并保留深浅色切换。
- 贡献者页已上线 `/contribute/`：邮件流程（全站唯一收件地址 `agent@aiexpclub.com`，主题前缀「加入申请」），
  支持复制给 AI 的提示词、预填主题与正文的 `mailto` 链接，以及非安全上下文下的复制兜底；
  页脚「参与」列与移动端「更多」抽屉都提供「加入维护组」入口，对应技能包的分节是
  `src/features/skills/packages/aiexpclubskills/references/02-contributor.md`。
- 字体已改为 Fontsource 自托管，页面不再请求 Google Fonts；中文使用系统字体栈，有利于首屏速度与国内访问。
- 成员分享已下线自建板块：`/shares/` 页面、分享投稿页与 `features/shares` 全部移除，`kind` 不再接受 `share`。
  内容（羊毛、工具、别人的 PPT）统一并进 ima 知识库，链接填 `src/shared/config/site.ts` 的
  `external.imaKnowledge`，首页「栏目介绍」按它渲染这一行站外入口（留空则整行保留但不可点击，提示「链接待补」）。
- 公告页已上线 `/notice/`：使用全站页头与页脚，正文为窄栏公告列表，条目写在
  `src/features/notice/data/notices.json`（标题与空态在 `lib/copy.ts`）；清空后页面显示空态文案。页脚提供「公告」入口，sitemap、`llms.txt` 与 SEO 输出校验已同步包含该页。
- Agent Skills 目录已上线 `/skills/`：只维护**一个**技能包
  `src/features/skills/packages/aiexpclubskills/SKILL.md`，通过 `src/content.config.ts` 的 `skills` 集合加载。
- 一个技能包覆盖四件事：推荐成员项目、成为贡献者、建议与反馈、退出维护组。入口 `SKILL.md` 只做渐进披露：
  一张意图分流表 + 四节共用的底线，细节拆到同目录 `references/01-project.md`、`02-contributor.md`、
  `03-feedback.md`、`04-leave.md`，AI 判断出是哪件事后只读对应那一份；收件地址统一是 `agent@aiexpclub.com`，
  靠主题前缀分流，发送前必须展示草稿并得到用户确认，没发出就不许说已提交。
- 只留一个链接：`https://www.aiexpclub.com/skills/aiexpclubskills/SKILL.md`。用户把这一句发给任何 AI，它就按自己的
  意图读对应那一份分节，不必再记四个地址。（第一节负责「成员项目」：`index.html` + 素材文件夹 + `aiexpclub-post` 元数据块，
  社群月报由管理员发布，不单独给成员月报 Skill。）
- 每个 Skill 自动生成四类入口：简洁的 Skill 页面 `/skills/<name>/`（页脚列出各分节链接）、保留 frontmatter 的原始技能包
  `/skills/<name>/SKILL.md`、分节原文 `/skills/<name>/references/<file>.md`，以及机器可读总目录 `/skills/index.json`
  （每个技能带 `references` 数组）。`SKILL.md` 另留一段「分节打不开时的底线」，不能抓链接的 AI 也照此处理。
  Skill 页面只展示名称、说明与提示词原文，把网址发给 AI 让它打开即可使用；反馈页 `/feedback/`、退出说明页 `/leave/` 等人工入口只放在页脚。
- 建议与反馈页 `/feedback/` 与退出维护组页 `/leave/` 保持独立：反馈页是用户自己填写并发送邮件的动作页，
  退出页是只读的说明页，两者都不放在 `/skills/` 下，也不计入 Skill 数量。
- 推荐项目说明页 `/submit/` 已改为**纯静态**：给 AI 的提示词（Skill 地址）与「发邮件」按钮，
  没有表单、没有上传、没有请求。文件要求与三步流程只写在 Skill 里，页面不复述，
  避免两处口径各自漂移；站点回到零服务端，收稿靠一条 `npm run accept`，
  详见 [docs/submission-pipeline.md](docs/submission-pipeline.md)。
- 已落地自动化约束：架构检查脚本、13 项护栏测试、Prettier 格式检查、CI 工作流与提交前钩子。
- 已落地 SEO / GEO 模块与构建后 SEO 输出校验。
- 移动端（≤767px）已切换为独立 App 式体验：顶部 App Bar、底部 5 个 Tab（首页 / 项目 / 推荐 / 公告 / 更多，
  中央「推荐」是主操作）、「更多」底部抽屉、卡片式首页 / 列表页 / 表单页，以及刘海与底部安全区适配；
  桌面端继续使用原页头与页脚。
- PWA 已补齐 `standalone` 安装模式、主屏快捷方式、「添加到主屏幕」入口与 Service Worker：
  HTML 走网络优先、静态资源走缓存优先，离线时回退到已缓存的页面。
- 导航已统一为「社群月报 / 成员项目」，关于页入口保留在页脚；模型年鉴已从主导航下线，
  ima 知识库作为站外入口出现在首页「栏目介绍」（不在主导航与页脚占位）。
- Skills 不再暴露入口：`/skills/` 目录与 `/skills/<name>/SKILL.md` 页面都还在、构建照常、
  sitemap 与 `/llms.txt` 也仍收录，但主导航、站头 Tab、页脚、移动端 Tab 与首页栏目介绍里都没有链接，
  只能凭地址直接访问；`/submit/` 页里仍保留指向 `aiexpclubskills` 技能包原文的功能链接。
- 「社群月报」`/monthly/` 已上线：每月把群里的讨论、经验与踩坑合订成一篇，攒够就发。
  每期是一个单文件 HTML，放 `public/monthly/`；`src/features/monthly/lib/monthly.ts` 在构建时扫这个
  目录、读文件头部的 `<script type="application/json" id="aiexpclub-post">` 元数据（`kind` 为 `monthly`），据此生成列表
  （字段规范见 `src/shared/content/meta.ts`，月报由管理员发布，成员不投这一路）。目录为空时页面显示「第一期正在整理，攒够一个月就发」。
  元数据缺字段或 JSON 写坏的文件会被跳过并在构建日志里打警告，不会让构建失败。
  同一份扫描结果还生成了 RSS 订阅：`/monthly/feed.xml`（最多最近 20 期，只带摘要与原文链接），
  `/monthly/` 页面的 `<head>` 带 `rel="alternate"` 自动发现，页脚「更多」列也有一行 `RSS 订阅`。
- 「贡献者」`/contributors/` 已上线：只有圆形头像与昵称，左对齐排成网格，页脚「参与」列有入口。
  名单由 `src/features/contributors/lib/contributors.ts` 在构建时从已发布的月报与项目元数据里按 `author` 自动汇总，
  没给头像时用昵称首字画一个圆圈（`monogram()`），有头像就按文章目录解析成站内地址。
  收录只写本人同意公开的昵称与头像，不写真名、公司与微信号。
- 「成员项目」`/projects/` 已上线：列表在构建时扫 `public/projects/<slug>/index.html` 的元数据生成，
  收一份「页面文件夹」（`index.html` + 素材，压成 zip 发邮件），管理员跑 `npm run accept` 收进仓库后随构建上线。
- 关于页内容可在 `src/features/about/` 内继续调整；首页栏目数量与最近更新在
  `src/features/home/lib/content.ts` 中维护。
- 模型年鉴、文章详情、活动、成员、招新等功能尚未实现；后续内容型功能上线时，按架构文档在
  `src/content.config.ts` 扩展内容集合，同时按 SEO 文档为详情页接入 `Article` / `Event` 结构化数据与分享图。
- 官方社交主页、X/Twitter 账号与分析工具尚未配置；首次部署后在 Google Search Console、
  Bing Webmaster Tools（以及面向中国大陆的百度搜索资源平台）提交 sitemap。
