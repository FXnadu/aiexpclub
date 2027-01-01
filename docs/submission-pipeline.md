# 投稿链路（邮件只做通知，文件走 HTTP）

给成员投稿用的最小服务端：收稿、校验、预览、审核、发布。设计原则是**每个环节只做自己擅长的事**：

- **身份**：签名令牌（激活链接 / 登录链接 / 长期 `member_key`），不看发件人地址
- **传输**：HTTP 上传，大文件走 Blob 预签名直传，字节不经过函数
- **存储**：元数据在 Postgres，HTML 原文在 Blob
- **通知**：邮件只发信，不承载内容；发不出去不影响投稿是否成功
- **发布**：调 GitHub API 提交一次 commit，让 Actions 跑门禁后由 Pages 部署

「发信」这一步是可替换的：国内机器跑 SMTP 是一种；**没有邮箱服务商时，管理员在 `/admin/`
的「待发邮件」里复制链接人工发出去**，是同样合法的一条通路。上线不依赖邮箱，只依赖数据库与 Blob。

## 目录

```text
db/migrations/0001_init.sql                 Postgres 表结构
edgeone.json                  EdgeOne 构建与函数配置
cloud-functions/
├── api/[[default]].js        全部接口（catch-all）
└── _lib/
    ├── env.js                环境变量
    ├── http.js               JSON / cookie / 沙箱响应头
    ├── pg.js                 连接池（max 很小，适配 serverless）
    ├── blob.js               Blob 读写 + 预签名直传
    ├── token.js              HMAC 令牌与成员密钥
    ├── mail.js               邮件模板与入队
    └── github.js             提交到仓库
src/shared/content/meta.ts    元数据校验（构建期与接口共用，唯一规则来源）
scripts/api-dev.mjs           本地跑 API
```

## 接口

| 方法 | 路径                                 | 谁能调                       | 作用                                                              |
| ---- | ------------------------------------ | ---------------------------- | ----------------------------------------------------------------- |
| GET  | `/api/health`                        | 公开                         | 连通性检查 + `missing` 列出还没配的必填变量                       |
| POST | `/api/members`                       | 公开                         | 申请入会，发激活信（同一邮箱一天一封）                            |
| GET  | `/api/members/verify?t=`             | 持链接者                     | 激活邮箱，返回长期 `member_key`（只显示一次），同时种登录 cookie  |
| POST | `/api/session`                       | 公开                         | 发登录链接（10 分钟有效，不泄露邮箱是否存在）                     |
| GET  | `/api/session/verify?t=`             | 持链接者                     | 种 7 天会话 cookie                                                |
| POST | `/api/session/logout`                | 已登录                       | 清 cookie                                                         |
| GET  | `/api/me`                            | 成员 / 管理员                | 回显身份（页面据此切「已登录 / 身份面板」）                       |
| POST | `/api/uploads/sign`                  | 成员                         | 校验元数据 + 配额，建投稿记录，返回预签名上传地址                 |
| POST | `/api/uploads/:id/complete`          | 作者                         | 文件到位后做严格校验，通过则转 `validated` 并回执带预览           |
| GET  | `/api/submissions`                   | 成员 / 管理员                | 列表（管理员可带 `?status=`），每行附带 1 小时有效的 `previewUrl` |
| GET  | `/api/submissions/:id`               | 作者 / 管理员                | 单条状态                                                          |
| GET  | `/api/preview/:id?t=`                | 持预览链接者 / 作者 / 管理员 | 沙箱渲染投稿 HTML                                                 |
| POST | `/api/internal/outbox/claim`         | 内部令牌                     | 国内机器取一封待发邮件（`FOR UPDATE SKIP LOCKED`）                |
| POST | `/api/internal/outbox/:id/sent`      | 内部令牌                     | 回写发送结果，失败三次进 `failed`                                 |
| GET  | `/api/internal/blob`                 | 内部令牌                     | 诊断：命名空间是否已创建、待审文件数                              |
| POST | `/api/internal/cleanup`              | 内部令牌                     | 清理超时未上传的投稿（默认 7 天）                                 |
| POST | `/api/admin/submissions/:id/approve` | 管理员                       | 提交到仓库 → 状态 `published` → 发发布通知                        |
| POST | `/api/admin/submissions/:id/reject`  | 管理员                       | 驳回 + 原因回信                                                   |
| GET  | `/api/admin/outbox?status=queued`    | 管理员                       | 待发邮件队列：没有发信机时从这里复制链接人工投递                  |
| POST | `/api/admin/outbox/:id/sent`         | 管理员                       | 人工已投递，标记完成，不再出现在队列里                            |

三种凭证：

- **成员**：`Authorization: Bearer mk_...`（给 AI 用）或 `aec_session` cookie（给浏览器用）
- **管理员**：`Authorization: Bearer <ADMIN_TOKEN>`
- **内部**：`x-internal-token: <INTERNAL_TOKEN>`，只给国内那台发信机用

## 安全要点

1. **投稿 HTML 永不与主站同源渲染**。预览响应带
   `Content-Security-Policy: sandbox allow-scripts ...; default-src 'none'`，文档被强制成不透明源，
   脚本能跑但读不到 cookie 和 localStorage。发布后的正式页同样需要这条头，见下面「待确认」。
2. **文件名全部由服务端生成**（`s_xxx`、`monthly-001.html`），用户给的文件名一律丢弃，防路径穿越。
3. **校验在上传时完成**，不看构建日志：字段错、`<h1>` 与 `title` 不一致、引用外部 CSS/JS/图片、
   超过 5MB，都会当场返回 422 并把具体字段写进回执邮件。
4. **邮件幂等**：`mail_outbox.dedupe_key` 唯一，重投同一封邮件不会发两次。
5. **发布可追溯**：每次发布是一次 commit，回滚用 `git revert`，数据库只记状态。

## Blob 要点（按官方文档）

1. **命名空间不用提前建**。第一次调用 `getStore('aiexpclub')` 时平台会自动创建，
   控制台里只能只读浏览。所以上线后随便触发一次请求，命名空间就出现了；
   用 `GET /api/internal/blob` 可以确认它确实建好了。
2. **预签名 URL 与 Content-Type 绑死**。签发时传了 `text/html; charset=utf-8`，
   客户端 PUT 必须带完全相同的头，否则直接 403。`/api/uploads/sign` 会把
   `contentType` 一起返回，前端照抄，别用 `file.type` 猜。
3. **Key 按日期分目录**：`pending/2026-12-30/s_xxx/page.html`。
   `POST /api/internal/cleanup` 按天数清理，删文件的同时把记录标成 `abandoned`。
4. **Blob 不是图床**。官方明确说不建议当公网图床/CDN 用，所以预览必须经由函数出口
   （`/api/preview/:id`），而不是给它一个公开直链。
5. **强一致读只在必要时用**。预览、审核、发布这三处都必须读到刚写进去的内容，
   所以这几个读都带 `consistency: 'strong'`。

## 环境变量

见 `.env.example`。必填六项：`TOKEN_SECRET`、`SITE_URL`、`INTERNAL_TOKEN`、`ADMIN_TOKEN`、
`GITHUB_REPO`、`GITHUB_TOKEN`；数据库的 `AEC_DATA_URL` / `AEC_DATA_SECRET_KEY` 由控制台
「绑定数据库」自动注入（前缀 `AEC_DATA`），不手填。

## 本地跑通（不需要 EdgeOne）

1. 复制 `.env.example` 为 `.env.local`，填上 `AEC_DATA_URL` / `AEC_DATA_SECRET_KEY`（控制台
   `makers db credential <db>` 可查），并把 `LOCAL_BLOB_DIR` 指向仓库外的一个目录
   （比如 `E:/junyudeng/aiexpclub-local-blob`）。
2. 数据库的表和函数由平台在部署时自动执行 `db/migrations/*.sql`；本地要手动时用控制台
   SQL 编辑器跑一遍这两个文件。
3. `npm run api:dev`，然后：

```bash
curl http://localhost:8787/api/health

# 申请入会（激活链接会落进 mail_outbox 表，直接查表拿 t 参数）
curl -X POST http://localhost:8787/api/members \
  -H 'content-type: application/json' \
  -d '{"name":"yu","email":"you@example.com"}'

# 激活后拿到 mk_ 开头的密钥，用它申请上传
curl -X POST http://localhost:8787/api/uploads/sign \
  -H 'authorization: Bearer mk_xxx' \
  -H 'content-type: application/json' \
  -d '{"kind":"monthly","meta":{"issue":"001","kind":"月报","date":"2026-12-31","title":"……","summary":"……"}}'
```

本地模式下 `uploadUrl` 为 `null`，把 HTML 直接放进 complete 接口：

```bash
curl -X POST http://localhost:8787/api/uploads/s_xxx/complete \
  -H 'authorization: Bearer mk_xxx' \
  -H 'content-type: application/json' \
  -d "{\"html\": $(python -c 'import json,sys;print(json.dumps(open(\"monthly-001.html\",encoding=\"utf-8\").read()))')}"
```

## 上线步骤

按 [deploy.md](deploy.md) 的清单走，这里是动作顺序：

1. **建 EdgeOne 项目**，区域选「全球可用区（不含中国大陆）」，绑定 `aiexpclub.com`。
   该区域下**大陆访问项目默认域名会 401**，必须走自定义域。
2. **建表交给平台**：`edgeone.json` 里 `integrations.postgres.migrations` 指向 `db/migrations`，
   生产部署构建成功后会按文件名顺序执行，脚本已写成 `create ... if not exists`，重复跑无副作用。
   项目没绑 PgSQL 时这一步不会执行，所以先绑库再看构建日志。
3. 把 `.env.example` 里的变量填进项目设置，`GITHUB_TOKEN` 用 fine-grained PAT，只给 `contents: write`。
   Blob 命名空间 `aiexpclub` 不用提前建，第一次调用自动创建。
4. 推送代码，确认构建日志里 `cloud-functions/` 被识别为函数、`/api/health` 能通。
5. 配好 CI 的 `EDGEONE_API_TOKEN` 与 `EDGEONE_PROJECT`，让 `main` 上的部署只从 Actions 走。
6. 大陆手机 + 微信内置浏览器验收：申请入会 → 收激活信 → 拿 `mk_` → 传一份 3MB 的 HTML → 打开预览。

## 国内发信机（那一刻钟的脚本）

国内服务器只做出站，不需要公网入口：

```js
// 每 30 秒一次
const claim = await fetch(`${API}/api/internal/outbox/claim`, {
  method: 'POST',
  headers: { 'x-internal-token': TOKEN },
});
const { mail } = await claim.json();
if (mail) {
  // 用企业邮 SMTP 发送（nodemailer），From 用 agent@aiexpclub.com
  await fetch(`${API}/api/internal/outbox/${mail.id}/sent`, {
    method: 'POST',
    headers: { 'x-internal-token': TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ ok: sentOk, error: sentOk ? undefined : lastError }),
  });
}
```

境外函数出站常被封 25 端口，且发往 QQ / 163 的到达率靠国内出口才有保障——这就是把发信留在这台机器上的原因。

## 已按官方文档确认

- **静态路径可以设响应头**：`edgeone.json` 的 `headers` 支持精确路径与 `*` 通配，已给
  `/monthly/monthly-*.html`、`/monthly/weekly-*.html`、`/monthly/daily-*.html` 与
  `/projects/*/index.html` 四条规则加上和预览接口
  一致的 CSP `sandbox`（不打开 `allow-same-origin`），`/monthly/`、`/projects/` 列表页不受影响。改 CSP 时两处同步改。
  成员分享不再发布站内页面（改指向飞书文档），所以没有 `/shares/` 的规则。
- **构建镜像 Node 版本**：`nodeVersion` 只能填平台列表里的值，`22` 这种写法非法；项目 `engines` 要求
  `>=22.23.4`，所以填 `24.11.0`。
- **环境变量走 `context.env`**：函数入口先 `primeEnv(context.env)`，`_lib/env.js` 统一从这里读。
- **定时任务不能带自定义 header**：`schedules` 只能发 HTTP + JSON，而 `/api/internal/cleanup` 要
  `x-internal-token`，所以清理仍由国内机器的 cron 打。

## 仍需实测

- **Data API 的实际表现**：这是 Beta 服务，单请求单语句、无事务，所有多步操作都走 `rpc()` 调 SQL 函数。
  部署后要跑一遍完整链路（申请→激活→投稿→审核→发布）确认无遗漏。
- **`cloud-functions` 能否跨目录引用 `src/shared/content/meta.ts`**。EdgeOne 用 esbuild 打包，
  理论上认 `.ts`；如果构建时提示解析失败，把这个文件改名为 `meta.mjs`，
  同步改两处 import（`monthly.ts` 与 `api/[[default]].js`）即可，逻辑不用动。
- **浏览器直传 Blob 的 CORS**：预签名 PUT 从页面发出，需要平台放行跨域；不通就回落成表单上传
  （前端已写好回落，5MB 以内能过）。

## 还没做（下一步）

- **接上真实凭证**：PgSQL 连接串、EdgeOne 项目与域名、只带 `contents: write` 的 PAT、邮箱服务商。
- **部署这一步要看住**：`.github/workflows/ci.yml` 的 `deploy` 作业需要 Secrets 里的 `EDGEONE_API_TOKEN`
  与 Variables 里的 `EDGEONE_PROJECT`；缺任何一个，`Deploy to EdgeOne Pages` 会**静默跳过**，
  run 仍然显示绿灯，站点不会重建——发布后的内容也就不会出现在列表里。
- **投稿通道只剩一个**：`POST /api/uploads/sign` 的 `kind` 只接受 `project`；成员分享已下线自建板块，
  内容统一收在飞书文档里（`siteConfig.external.feishuShares`）。月报由管理员发布，不走成员投稿接口。
- **正式入会审核**：`/api/members` 目前是「登记 + 邮箱确认」就生效，如果要控制成员质量，
  需要在激活前加一道人工确认，状态机里预留了 `pending`。
