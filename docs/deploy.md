# 部署手册（EdgeOne Pages · 国际版）

这份文档只讲「上线这一步怎么走」：先对清单查缺，再按顺序操作，最后照验收清单确认。
平台约束的来由写在 [architecture.md](architecture.md) §14.5，接口细节写在
[submission-pipeline.md](submission-pipeline.md)。

## 0. 开始前：你手上还缺什么

| 项                | 现在的状态                                                   | 要做什么                                                                      |
| ----------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 域名 DNS          | `aiexpclub.com` 的 NS 已在 `ns1/ns2.teodns.com`              | 不用搬 DNS。建好项目后在控制台绑自定义域，A/CNAME 记录自动或手动加上即可      |
| ICP 备案          | 没有，也不需要                                               | 国际版选「海外加速（不含中国大陆）」，走自定义域就能访问                      |
| 邮箱 MX           | 空，`agent@aiexpclub.com` 现在收不到信                       | **可以先跳过**：激活/登录链接改由 `/admin/` 的「待发邮件」人工转发，见第 7 节 |
| GitHub 仓库       | 无 remote、`main` 还没有 commit                              | `git remote add` + 首次提交 + push，见第 2 步                                 |
| PgSQL             | 控制台「存储 → PostgreSQL」建一个，绑到项目，前缀 `AEC_DATA` | 见第 6 步                                                                     |
| Blob 存储         | 可用（命名空间不用建）                                       | 首次调用 `/api/internal/blob` 时自动创建                                      |
| GitHub PAT        | 没有                                                         | fine-grained，只选这个仓库，只给 `Contents: read and write`                   |
| EdgeOne API Token | 没有                                                         | 控制台建一个，给 CI 用；建项目的首次部署可以直接用同一个                      |
| 国内发信机        | 有服务器，脚本还没写                                         | 邮件发不出去不影响投稿能否成功，可以先上线再补                                |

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

> 项目**已经建好**、而且控制台「项目 → 设置 → Git 管理」里显示挂着仓库时，整节跳过、第 8 节也跳过：
> 平台会在每次 push 时自己构建上线，CI 的 `deploy` 步骤会因为没配变量自动 skip。
> 想改成严格门禁再回来走这两节（先「解除关联」，再配 Token）。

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

在项目 → 域名管理里加 `aiexpclub.com` 和 `www.aiexpclub.com`，两个都绑。
裸域是 SEO 规范地址（`src/shared/config/site.ts` 的 `url`），www 是实际跑着的主机名；
两者都能打开后，把裸域 301 到 www（或反过来，二选一，别两个都当主站）。
DNS 已经在 TeoDNS 上，同一账号下通常一键写入；手动加的话就是 CNAME 到平台给的加速域名。
绑完就等证书签发，`https://www.aiexpclub.com` 能打开且浏览器不报证书错误即成功。

**目前裸域 `aiexpclub.com` 还没有解析**，只有 www 能打开。所以 `SITE_URL` 填 www，
等裸域解析好、证书签下来之后再考虑是否换回裸域。

大陆访问**项目默认域名**会 401，这是海外加速区的策略，不是配置错误——必须用自定义域。

## 5. 环境变量（项目设置里填）

| 变量             | 怎么来                                                                 |
| ---------------- | ---------------------------------------------------------------------- |
| `TOKEN_SECRET`   | 随机 32 字节 base64url，签激活/登录/预览令牌用，换了所有人都要重新登录 |
| `SITE_URL`       | `https://www.aiexpclub.com`（填实际能打开的地址，邮件里的链接靠它拼）  |
| `INTERNAL_TOKEN` | 随机串，只给国内发信机                                                 |
| `ADMIN_TOKEN`    | 随机串，`/admin/` 的备用入口（正常走账号登录），别和上面两个复用       |
| `GITHUB_REPO`    | `FXnadu/aiexpclub`                                                     |
| `GITHUB_TOKEN`   | fine-grained PAT，仅此仓库，`Contents: read and write`                 |
| `GITHUB_BRANCH`  | `main`（可选，默认就是 main）                                          |

数据库的 `AEC_DATA_URL` / `AEC_DATA_SECRET_KEY` **不用手填**，绑定数据库时平台自动注入（见第 6 节）。

生成随机串：

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

三个密钥各跑一次，别用同一个值。填完重新部署一次让变量生效。

## 6. 数据库（EdgeOne 托管 PostgreSQL）

项目用的就是控制台「存储 → PostgreSQL」里的托管库，不需要外部数据库。

1. **建库**：控制台 → 存储 → PostgreSQL → 创建数据库，名称 `aiexpclub_data`，地域选新加坡
   （函数在新加坡，同区延迟最低；地域建后不可改）。
2. **绑定到项目**：数据库详情 → 项目绑定 → 选 `aiexpclub` 项目，变量前缀填 `AEC_DATA`，确认。
   绑定后平台自动注入 `AEC_DATA_URL`、`AEC_DATA_PUBLISHABLE_KEY`、`AEC_DATA_SECRET_KEY`，下次部署生效。
   （不要填 `VITE_` / `NEXT_PUBLIC_` / `PUBLIC_` 这类前缀，否则私钥会被打进前端。）
3. **重新部署**：让注入的变量和 `db/migrations` 里的建表脚本一起生效——生产部署构建成功后，
   平台按文件名顺序执行 `0001_init.sql`（建表）、`0002_functions.sql`（Data API 用的 SQL 函数）、
   `0003_admins.sql`（管理员账号表）、`0004_admin_functions.sql`（登录防爆破函数）。
4. **确认连通**（部署后跑）：

```powershell
curl.exe -X POST https://www.aiexpclub.com/api/internal/cleanup `
  -H "x-internal-token: <INTERNAL_TOKEN>"
```

返回 `{"ok":true,...}` 说明变量、表、函数都通了；报 `42P01` 就是迁移没执行，用控制台 SQL 编辑器
手动跑一遍 `db/migrations` 下所有文件。

## 6.5 后台账号（多人管理）

后台默认用**账号密码**登录，每人一个账号，登录后 7 天内免输。`ADMIN_TOKEN` 保留为备用入口
（登录框下方「用管理员令牌进入」），账号系统出问题时用它应急。

账号管理脚本在本地跑，先在 `.env.local`（不进仓库）里放数据库私钥：
`AEC_DATA_URL` 和 `AEC_DATA_SECRET_KEY`，在控制台 → 存储 → PostgreSQL → `aiexpclub_data` → 凭证 里复制。

```powershell
npm run admin:create  <用户名>   # 新建账号，提示输入密码（至少 10 位）
npm run admin:reset   <用户名>   # 忘记密码时重置
npm run admin:list                # 列出所有账号
npm run admin:disable <用户名>   # 停用（离职 / 不再需要）
npm run admin:enable  <用户名>   # 恢复
```

密码只存 scrypt 哈希，脚本不保存明文；10 分钟内同一账号错 5 次会被暂时拒绝。

## 7. 邮箱（可以先跳过）

这一层只做两件事：**收申请**、**发通知**。字节一律不走邮件。
**没配邮箱也能把其他部分全部跑起来**，区别只有一个：链路上的「链接」由你自己递过去。

没有任何收信/发信能力时这么用：

1. 打开 `/admin/`，填 `ADMIN_TOKEN` 进入。
2. 点「待发邮件」。有人申请入会，这里就会出现一条「激活信」，正文里有链接。
3. 点「复制链接」，用微信/QQ 发给本人。对方点开就是激活页，页面上给出 `mk_…` 密钥。
4. 发完点「标记已投递」，这条就从队列里消失。
5. 成员换了浏览器、丢了密钥，就在这一页填他的邮箱点「生成登录链接」，把新链接发给他。

这一步让激活链接经过你手上，等于**你就是那道审核**：谁能入会由你控制，别在公开群里直接转发。

真正接邮箱时再补这些（不影响前面跑通）：

- **收**：`agent@aiexpclub.com` 必须能收信。用 Email Routing 转发到你的常用邮箱最省事，
  也可以在域名上配企业邮的 MX。配完从外部邮箱发一封测试信确认。
- **发**：由国内那台机器用企业邮 SMTP 出站（脚本见 submission-pipeline.md 末节）。
  境外函数出站 25 端口常被封，且发往 QQ/163 的到达率靠国内出口才有保障。
  接上之后，管理员「复制链接」那一步就可以不做了。
- **四条 DNS 记录**：MX、SPF（`v=spf1 include:... ~all`）、DKIM（服务商给的公钥）、
  DMARC（先 `p=none` 收报告）。缺 DKIM 会被大量判垃圾邮件。
- 邮件发不出去不影响投稿成功：所有信都先进 `mail_outbox`，发信机失败三次进 `failed`，
  内容仍然在库里，补发即可。

## 8. CI 部署（可选：只在要「门禁过了才上线」时做）

**先看这一条**：如果控制台「项目 → 设置 → Git 管理 → 当前仓库」已经显示你的仓库，
说明平台自己在 main 上构建部署，`/admin/` 发布的 commit 也会自动上线。
这种情况下**本节整节可以不做**，`ci.yml` 里的 `deploy` 步骤会因为没配变量自动 skip；
代价是 CI 红了平台照样部署，门禁变成事后警报。

要做严格门禁时才配这两个（先把项目里的 Git 关联「解除关联」，否则平台仍会自己部署）：

仓库 → Settings → Secrets and variables → Actions：

- Secrets：`EDGEONE_API_TOKEN`（控制台 设置 → Tokens 里创建或复制）
- Variables：`EDGEONE_PROJECT` = `aiexpclub`

配好后，`main` 上的 push 会先跑 `verify`（架构 / 格式 / 护栏 / 类型 / 构建 / SEO 校验），
通过后才跑 `deploy` 调 `edgeone pages deploy`。两项缺任一项时，`deploy` 作业会**直接失败并点名缺哪一项**，
不再静默跳过——之前正是这种静默跳过，让线上停在旧构建好几轮没人发现。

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

1. `/submit/` 申请入会 → 去 `/admin/` 的「待发邮件」复制那条激活链接（配了邮箱就是收信）→
   打开链接拿到 `mk_` 开头的密钥（只显示一次，存好）。
2. 选一份 HTML → 预检面板显示期号、类型、标题字数、摘要字数、体积、发布路径，没有红字。
3. 提交 → `/submissions/` 里状态是「待审核」，能点开预览（预览页独立沙箱，样式正常）。
4. `/admin/` 用 `ADMIN_TOKEN` 登录 → 通过 → 收到发布信 → 列表里出现新一期 → 直接访问
   `/monthly/monthly-00N.html` 能看到内容，响应头带 `content-security-policy: sandbox ...`。
5. 故意投一份 `title` 和 `<h1>` 不一致的文件，确认当场 422 并指出字段，而不是等构建失败。

## 10. 出问题时

- **部署成功但 `/api/*` 全 404**：函数目录名不对，或 `src/pages/` 里有同名静态路由把它盖住了。
- **`/api/health` 200 但其他接口 500**：先看 `/api/health` 的 `missing` 里有没有 `AEC_DATA_*`——有就是没绑库
  或绑了没重新部署；再看函数日志，`42P01` 是迁移没跑（用控制台 SQL 编辑器手动执行 `db/migrations`）。
- **上传 403**：PUT 时带的 `Content-Type` 和签发时不一致，前端要用接口回传的 `contentType` 原样带。
- **构建日志报 `Could not resolve "@edgeone/makers-pg"`**：在 `edgeone.json` 的
  `cloudFunctions.nodejs.externalNodeModules` 里加 `"@edgeone/makers-pg"`，让构建器把它整体拷进产物。
- **构建日志报 `Could not resolve ".../meta.ts"`**：把 `src/shared/content/meta.ts` 改名为 `meta.mjs`
  （内容不用动），同步改 `cloud-functions/api/[[default]].js` 与 `src/features/monthly/lib/monthly.ts` 两处 import。
- **绑域名后大陆打不开**：确认加速区域是海外、用的是自定义域而不是 `*.edgeone.app` 默认域。
- **发布没触发部署**：看 Actions 里 `deploy` 是 skipped 还是 failed；skipped 就是 secrets 没配。
- **要回滚**：每次发布是一次 commit，`git revert <commit>` 推上去，CI 会重新部署回上一版。
