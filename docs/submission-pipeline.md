# 内容上线流程

站点是纯静态的：没有账号、没有上传接口、没有审核后台。内容进站的唯一方式是**文件进仓库**，
发布就是一次 commit，回滚就是一次 `git revert`。

这份文档讲三件事：收稿命令怎么用、文件落在哪、发布页为什么需要那条 CSP 头。

## 1. 一条路：文件进仓库

```text
成员邮件（附件是一份单文件 HTML）
        ↓
npm run accept -- <文件>        校验元数据 → 落到 public/ 对应目录
        ↓
git add / commit / push         「发布」= 这次 commit
        ↓
CI: verify → deploy             门禁过了才部署，构建期扫描目录生成列表
```

没有排队、没有状态机、没有待审核表。管理员就是审核：看一眼、跑一条命令、提交。

## 2. 收稿命令

```powershell
npm run accept -- "C:\Users\you\Downloads\我的项目.html"
npm run accept -- .\某个.html --slug=my-project   # 指定目录名
npm run accept -- .\某个.html --force             # 覆盖已存在的同名项目
```

它做四件事：

1. 读文件，跑 `validatePostDocument({ strict: true })`（与构建期同一份规则，但走严格模式：
   外链、同目录相对资源、相对路径头像、缺 `<meta charset="utf-8">` 都在这一步拦住）——不合格直接列出字段并退出，不会写任何文件；
2. 按 `kind` 算出落点（见下表），需要时建目录；
3. 目标已存在就拒绝，除非加 `--force`，避免同名项目被悄悄覆盖；
4. 打印落点、体积、署名、上线后的地址，以及后续的 `git add` / `commit` / `push` 命令。

拒绝条件：不是 `.html`（站点不收压缩包和多文件）、超过 5MB、元数据块缺失或字段不合规。

## 3. 落点

| 内容     | kind      | 落点                                  | 上线地址                        |
| -------- | --------- | ------------------------------------- | ------------------------------- |
| 成员项目 | `project` | `public/projects/<slug>/index.html`   | `/projects/<slug>/`             |
| 社群月报 | `monthly` | `public/monthly/monthly-<issue>.html` | `/monthly/monthly-<issue>.html` |

`<slug>` 来自元数据里的 `slug`，没填就由标题生成；`<issue>` 来自 `issue` 字段（三位数）。

两者都由 `publishPathOf()` 在 `src/shared/content/meta.ts` 里定义，列表页的 href 用同一份规则生成，
所以不会出现「文件放对了、列表链接错了」。

## 4. 元数据规则

规则只有一份：`src/shared/content/meta.ts`（`validatePostDocument` / `validatePostMeta`）。
必填 `kind`、`title`、`summary`；`project` 还必须署 `author`，可选 `slug`、`tags`、`avatar`、`homepage`；`monthly` 需要 `issue`、`date`，
`author` 可选，另可选 `period`、`highlights`。`homepage` 只收 `http(s)://` 开头的完整地址，写半截（`example.com`）会被拒——
贡献者页会把它的昵称变成链接，半截地址拼到本站路径下就是 404。

规则里还拦这些常见问题：标题与 `<h1>` 不一致、摘要过短过长、引用外部域名的 CSS/JS/图片/字体、
文件体积超限。写错了构建期会跳过该文件并在日志里打警告，收稿命令则直接拒绝——后者更早、更好改。

收稿走严格模式，额外拦这几件最容易「收下来却不能用」的事：

- **正文 `<h1>` 与 title 不一致**（或没有 `<h1>`）：列表显示 title、点进去是另一个标题，读者会以为走错页面；
- **同目录相对资源**（`./local.png`、`images/x.css`）：只收单个 HTML，这些文件不会跟着进仓库，
  而且发布页的 CSP 只允许 `img-src data:`，放上去就是死图；
- **相对路径头像**（`./avatar.png`）：贡献者页会拿它当站内地址拼，文件不存在就只剩首字圆圈；
- **缺 `<meta charset="utf-8">`**：静态托管不带 charset，中文会按系统编码猜，容易整页乱码。

## 5. 发布页的 CSP

成员交来的 HTML 会以站内路径提供，如果不加限制，它就能在站点源下读 cookie、调同源接口。
所以 `edgeone.json` 的 `headers` 给已发布页面加了：

```text
Content-Security-Policy: sandbox allow-scripts allow-forms allow-popups;
  default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:;
  script-src 'unsafe-inline'; base-uri 'none'
```

- 不打开 `allow-same-origin`：页面跑在独立源里，拿不到站点的存储与 cookie。
- 打开 `allow-popups`：项目页的主要作用是「跳到项目本体」，外链必须能开新窗口。
- `default-src 'none'` + `img-src data:`：只允许内联资源，与「不收外链素材」的约定一致。

目前三条规则：`/monthly/monthly-*.html`、`/projects/*/`、`/projects/*/index.html`。
注意不能写成 `/projects/*`：通配符会连列表页 `/projects/` 自己也匹配上，把它自己的样式表拦掉。
新增发布路径时必须同步加一条，否则新页面会裸奔。部署后用 `curl -I` 确认正式地址上确实带了 `sandbox` 头。

## 6. 部署

`main` 上的 push 触发 `.github/workflows/ci.yml`：

1. `verify`：架构检查、格式、护栏测试、类型检查、生产构建、构建后 SEO 校验；
2. `deploy`：`npx edgeone pages deploy -n "$EDGEONE_PROJECT" -t "$EDGEONE_API_TOKEN"`。

凭证在仓库 Settings → Secrets and variables → Actions：

- Secrets：`EDGEONE_API_TOKEN`
- Variables：`EDGEONE_PROJECT` = `aiexpclub`

缺任一项，`deploy` 会**直接失败并点名缺哪个**，不再静默跳过。之前正是静默跳过，让线上停在旧构建好几轮没人发现。

## 7. 常见问题

- **列表里没有新内容**：先看 `git log` 里 commit 有没有 push 成功，再看 Actions 的 `deploy` 是否成功，
  最后看构建日志有没有「元数据不合格，已跳过」的警告。
- **附件太大**：站点只收 5MB 以内单文件。让成员压图，或换成更低分辨率的内联图，不要改成压缩包。
- **同名项目冲突**：`accept` 会拒绝；确认要替换时用 `--force`，或者给一个不同的 `--slug`。
- **想撤回一期内容**：`git revert <commit>` 推上去，CI 重新部署即恢复。
