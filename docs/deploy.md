# 部署手册（EdgeOne Pages · 国际版）

这份文档只讲「上线这一步怎么走」：先对清单查缺，再按顺序操作，最后照验收清单确认。
平台约束的来由写在 [architecture.md](architecture.md) §14.5，接口细节写在
[submission-pipeline.md](submission-pipeline.md)。

## 0. 开始前：你手上还缺什么

| 项                | 现在的状态                                      | 要做什么                                                                 |
| ----------------- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| 域名 DNS          | `aiexpclub.com` 的 NS 已在 `ns1/ns2.teodns.com` | 不用搬 DNS。建好项目后在控制台绑自定义域，A/CNAME 记录自动或手动加上即可 |
| ICP 备案          | 没有，也不需要                                  | 国际版选「海外加速（不含中国大陆）」，走自定义域就能访问                 |
| 邮箱 MX           | 空，`hi@aiexpclub.com` 现在收不到信             | 先开通收信（Email Routing 或企业邮），MX + SPF + DKIM + DMARC 四条都要   |
| GitHub 仓库       | 无 remote、`main` 还没有 commit                 | `git remote add` + 首次提交 + push，见第 2 步                            |
| PgSQL             | 未开通                                          | 开库、绑到项目、把连接串填进 `DATABASE_URL`，见第 6 步                   |
| Blob 存储         | 可用（命名空间不用建）                          | 首次调用 `/api/internal/blob` 时自动创建                                 |
| GitHub PAT        | 没有                                            | fine-grained，只选这个仓库，只给 `Contents: read and write`              |
| EdgeOne API Token | 没有                                            | 控制台建一个，给 CI 用；建项目的首次部署可以直接用同一个                 |
| 国内发信机        | 有服务器，脚本还没写                            | 邮件发不出去不影响投稿能否成功，可以先上线再补                           |

## 1. 本地最后一遍

Node 版本要先对：本机默认 PATH 里的 Node 低于 `engines` 要求，跑命令前先把它顶上去。

```powershell
cd E:\junyudeng\aiexpclub
$env:Path = "C:\Program Files\nodejs;" + $env:Path
node -v          # 需要 24.x
npm run check    # 架构 / 格式 / 护栏 / 类型
npm run build    # 构建 + postbuild SEO 校验
```

两项都绿再往下。任何一项红都别部署——CI 也会拦，但本地发现问题比在流水线里翻日志快。

## 2. 推仓库

```powershell
git remote add origin git@github.com:<你的账号>/aiexpclub.git
git add -A
git commit -m "feat: 投稿链路改走 HTTP 直传 + Blob，邮件只做身份与通知"
git push -u origin main
```

仓库必须是公开可读或至少 CI 能拉；发布时服务端用 PAT 往 `main` 提 commit，所以 `main` 不要设保护规则
挡住 PAT（要么放开，要么把 PAT 对应的账号加进白名单）。

## 3. 建 EdgeOne Pages 项目（首次用 CLI，别用 Git 导入）

**不要用「导入 Git 仓库」的方式建项目**：那会让平台在每次 push 时自己构建部署，绕过 CI 门禁。
正确做法是建一个 CLI 部署的项目，之后所有部署都从 Actions 走。

```powershell
npx --yes edgeone pages deploy -n aiexpclub -a overseas -t <你的 EdgeOne API Token>
```

- `-n` 项目不存在则创建、存在则更新；`-a overseas` 只在创建时生效，表示海外加速（不含中国大陆）。
  如果你的 CLI 版本不认 `-a`，建完项目后在控制台把加速区域改成海外。
- 这条命令会自己跑 `installCommand` + `buildCommand`（读 `edgeone.json`），把 `dist/` 和
  `cloud-functions/` 一起打包上传。
- 构建日志里要能看到函数编译成功、`cloud-functions/api/[[default]].js` 被识别成 catch-all。
  看不到就检查目录名是不是 `cloud-functions`（不是 `node-functions`，那是旧项目的叫法）。

## 4. 绑域名

在项目 → 域名管理里加 `aiexpclub.com`（建议再加 `www`，设 301 到主域）。
DNS 已经在 TeoDNS 上，同一账号下通常一键写入；手动加的话就是 CNAME 到平台给的加速域名。
绑完就等证书签发，`https://aiexpclub.com` 能打开即成功。

大陆访问**项目默认域名**会 401，这是海外加速区的策略，不是配置错误——必须用自定义域。

## 5. 环境变量（项目设置里填）

| 变量             | 怎么来                                                                 |
| ---------------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`   | PgSQL 实例的连接串，带 `sslmode=require`；有 pooler 就用 pooler 地址   |
| `TOKEN_SECRET`   | 随机 32 字节 base64url，签激活/登录/预览令牌用，换了所有人都要重新登录 |
| `SITE_URL`       | `https://aiexpclub.com`                                                |
| `INTERNAL_TOKEN` | 随机串，只给国内发信机                                                 |
| `ADMIN_TOKEN`    | 随机串，`/admin/` 页面登录用，别和上面两个复用                         |
| `GITHUB_REPO`    | `账号/仓库名`                                                          |
| `GITHUB_TOKEN`   | fine-grained PAT，仅此仓库，`Contents: read and write`                 |
| `GITHUB_BRANCH`  | `main`（可选，默认就是 main）                                          |
| `BLOB_STORE`     | `aiexpclub`（可选，默认就是这个）                                      |
| `PG_POOL_MAX`    | `3`（可选；serverless 下连接数要省着用）                               |

生成随机串：

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

三个密钥各跑一次，别用同一个值。填完重新部署一次让变量生效。

## 6. 数据库

1. 控制台开通 PgSQL 并绑定到本项目，把连接串填进 `DATABASE_URL`。
2. 建表不用手动跑：`edgeone.json` 里 `integrations.postgres.migrations` 指向 `db/migrations`，
   生产部署构建成功后平台会按文件名顺序执行 `0001_init.sql`。脚本全是 `create ... if not exists`，
   跑几次都一样。
3. 不想等流水线，也可以本地用 `psql` 直接执行 `db/migrations/0001_init.sql`，两者不冲突。
4. 想确认真的建好了，调 `/api/internal/cleanup`（带内部令牌，只做超时清理，安全）：

```powershell
curl.exe -X POST https://aiexpclub.com/api/internal/cleanup `
  -H "x-internal-token: <INTERNAL_TOKEN>"
```

返回 `{"ok":true,...}` 说明连接串和表都通；报 `relation "submissions" does not exist` 就是建表没跑。

## 7. 邮箱

这一层只做两件事：**收申请**、**发通知**。字节一律不走邮件。

- **收**：`hi@aiexpclub.com` 必须能收信。用 Email Routing 转发到你的常用邮箱最省事，
  也可以在域名上配企业邮的 MX。配完从外部邮箱发一封测试信确认。
- **发**：由国内那台机器用企业邮 SMTP 出站（脚本见 submission-pipeline.md 末节）。
  境外函数出站 25 端口常被封，且发往 QQ/163 的到达率靠国内出口才有保障。
- **四条 DNS 记录**：MX、SPF（`v=spf1 include:... ~all`）、DKIM（服务商给的公钥）、
  DMARC（先 `p=none` 收报告）。缺 DKIM 会被大量判垃圾邮件。
- 邮件发不出去不影响投稿成功：所有信都先进 `mail_outbox`，发信机失败三次进 `failed`，
  内容仍然在库里，补发即可。

## 8. CI 部署（让发布真的过门禁）

仓库 → Settings：

- Secrets：`EDGEONE_API_TOKEN`
- Variables：`EDGEONE_PROJECT` = `aiexpclub`

配好后，`main` 上的 push 会先跑 `verify`（架构 / 格式 / 护栏 / 类型 / 构建 / SEO 校验），
通过后才跑 `deploy` 调 `edgeone pages deploy`。没配这两个值时 `deploy` 自动跳过，
所以先把它们配好，再开始用 `/admin/` 发布内容。

## 9. 验收清单

接口层（在任意机器上跑）：

```powershell
curl.exe https://aiexpclub.com/api/health
# {"ok":true,"local":false,"missing":[],...}
# missing 列出还没配的必填变量名（只报名字不报值）；不是空数组就先回去补第 5 步

curl.exe -i https://aiexpclub.com/api/me
# 401 + {"ok":false,"message":"未登录"}

curl.exe https://aiexpclub.com/api/internal/blob `
  -H "x-internal-token: <INTERNAL_TOKEN>"
# 200，命名空间 aiexpclub 已存在
```

浏览器层（大陆手机 + 微信内置浏览器各走一遍）：

1. `/submit/` 申请入会 → 收到激活信 → 点链接拿到 `mk_` 开头的密钥（只显示一次，存好）。
2. 选一份 HTML → 预检面板显示期号、类型、标题字数、摘要字数、体积、发布路径，没有红字。
3. 提交 → `/submissions/` 里状态是「待审核」，能点开预览（预览页独立沙箱，样式正常）。
4. `/admin/` 用 `ADMIN_TOKEN` 登录 → 通过 → 收到发布信 → 列表里出现新一期 → 直接访问
   `/monthly/monthly-00N.html` 能看到内容，响应头带 `content-security-policy: sandbox ...`。
5. 故意投一份 `title` 和 `<h1>` 不一致的文件，确认当场 422 并指出字段，而不是等构建失败。

## 10. 出问题时

- **部署成功但 `/api/*` 全 404**：函数目录名不对，或 `src/pages/` 里有同名静态路由把它盖住了。
- **`/api/health` 200 但其他接口 500**：多半是 `DATABASE_URL` 没配对，看函数日志里的报错；
  也可能是 `integrations.postgres.migrations` 没跑（项目没绑库时它静默跳过）。
- **上传 403**：PUT 时带的 `Content-Type` 和签发时不一致，前端要用接口回传的 `contentType` 原样带。
- **构建日志报 `Could not resolve "pg"`**：在 `edgeone.json` 的 `cloudFunctions.nodejs.externalNodeModules`
  里加 `"pg"`，让构建器把它整体拷进产物而不是打进来。
- **构建日志报 `Could not resolve ".../meta.ts"`**：把 `src/shared/content/meta.ts` 改名为 `meta.mjs`
  （内容不用动），同步改 `cloud-functions/api/[[default]].js` 与 `src/features/monthly/lib/monthly.ts` 两处 import。
- **绑域名后大陆打不开**：确认加速区域是海外、用的是自定义域而不是 `*.edgeone.app` 默认域。
- **发布没触发部署**：看 Actions 里 `deploy` 是 skipped 还是 failed；skipped 就是 secrets 没配。
- **要回滚**：每次发布是一次 commit，`git revert <commit>` 推上去，CI 会重新部署回上一版。
