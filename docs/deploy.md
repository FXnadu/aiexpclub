# 部署手册（EdgeOne Pages · 国际版）

这份文档只讲「上线这一步怎么走」：先对清单查缺，再按顺序操作，最后照验收清单确认。
平台约束的来由写在 [architecture.md](architecture.md) §14，内容怎么进站写在
[submission-pipeline.md](submission-pipeline.md)。

站点是纯静态的：没有数据库、没有服务端函数、没有环境变量需要填。部署只做一件事——
把 `dist/` 推上去。

## 0. 开始前：你手上还缺什么

| 项                | 现在的状态                                           | 要做什么                                                 |
| ----------------- | ---------------------------------------------------- | -------------------------------------------------------- |
| 域名 DNS          | `aiexpclub.com` 的 NS 已在 `ns1/ns2.teodns.com`      | 不用搬 DNS。建好项目后在控制台绑自定义域即可             |
| ICP 备案          | 没有，也不需要                                       | 国际版选「海外加速（不含中国大陆）」，走自定义域就能访问 |
| 邮箱 MX           | 空，`agent@aiexpclub.com` 现在收不到信               | **必须配**：这是唯一的收稿入口，见第 5 节                |
| GitHub 仓库       | 已有 remote `FXnadu/aiexpclub`，`main` 已推送        | 不用重建                                                 |
| EdgeOne 项目      | 已存在，但控制台里可能还挂着 Git 关联                | 确认「解除关联」，否则平台自己部署、绕过 CI，见第 3 节   |
| EdgeOne API Token | 已有或需重建                                         | 给 CI 用                                                 |
| GitHub 凭证       | `EDGEONE_API_TOKEN` / `EDGEONE_PROJECT` **两个都空** | 配这两个值，否则 `deploy` 直接失败，见第 6 节            |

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
git add -A
git commit -m "refactor: 收稿回到邮件 + 一条 accept 命令，站点回到纯静态"
git push origin main
```

`main` 不要设保护规则挡住 CI 的部署凭证；部署由一个 Token 触发，不走 PR。

## 3. EdgeOne Pages 项目

**不要用「导入 Git 仓库」的方式建项目**：那会让平台在每次 push 时自己构建部署，绕过 CI 门禁。
正确做法是项目只由 CLI / Actions 部署：

```powershell
npx --yes edgeone pages deploy -n aiexpclub -a overseas -t <你的 EdgeOne API Token>
```

- `-n` 项目不存在则创建、存在则更新；`-a overseas` 只在创建时生效，表示海外加速（不含中国大陆）。
- 这条命令会自己跑 `installCommand` + `buildCommand`（读 `edgeone.json`），只上传 `dist/`。
- 构建日志里不该再出现函数编译；`edgeone.json` 现在只有 `headers` 一节。

如果控制台「项目 → 设置 → Git 管理」显示挂着仓库，先「解除关联」再往下走；否则平台会在每次
push 时自己构建上线，CI 的 `deploy` 变成多余的一步。

## 4. 绑域名

在项目 → 域名管理里加 `aiexpclub.com` 和 `www.aiexpclub.com`，两个都绑。
DNS 已经在 TeoDNS 上，同一账号下通常一键写入；手动加就是 CNAME 到平台给的加速域名。

站点唯一地址定为 **`https://www.aiexpclub.com`**（`src/shared/config/site.ts` 的 `url`，canonical / OG / sitemap / llms.txt 都以它为准）。
裸域 `aiexpclub.com` 只做跳转到 www，不要同时对外用两个地址。

大陆访问**项目默认域名**会 401，这是海外加速区的策略，不是配置错误——必须用自定义域。

## 5. 邮箱（收稿的唯一入口）

现在没有 `mk_` 密钥、没有激活链接、没有发信队列，只有一个动作：成员把「页面文件夹」（`index.html` + 素材）压成
zip 发到 `agent@aiexpclub.com`，你收到后跑 `npm run accept`。

所以**收信必须真的能用**：

- **收**：用 Email Routing 把 `agent@aiexpclub.com` 转发到你的常用邮箱最省事，也可以在域名上配
  企业邮的 MX。配完从外部邮箱发一封带附件的测试信确认能收到。
- **四条 DNS 记录**：MX、SPF（`v=spf1 include:... ~all`）、DKIM（服务商给的公钥）、DMARC（先 `p=none`）。
  缺 DKIM 会被大量判垃圾邮件，附件容易一起丢。
- **附件大小**：多数邮箱单封上限 25MB，站点收 20MB 以内的项目文件夹、5MB 以内的单个 HTML，通常够用。超了就让成员压图。
- **发**：不需要发信能力。回信直接用你的邮箱回，站点不做自动回复。

## 6. CI 部署

仓库 → Settings → Secrets and variables → Actions：

- Secrets：`EDGEONE_API_TOKEN`（控制台 设置 → Tokens 里创建或复制）
- Variables：`EDGEONE_PROJECT` = `aiexpclub`

配好后 `main` 上的 push 会先跑 `verify`（架构 / 格式 / 护栏 / 类型 / 构建 / SEO 校验），
通过后才跑 `deploy` 调 `edgeone pages deploy`。两项缺任一项时 `deploy` 会**直接失败并点名缺哪一项**，
不再静默跳过——之前正是这种静默跳过，让线上停在旧构建好几轮没人发现。

> 当前状态：两个值都还取不到，`deploy` 报
> 「缺少部署配置，本次未部署：`EDGEONE_API_TOKEN（Secrets）` `EDGEONE_PROJECT（Variables）`」。
> 常见原因是建在了另一套「Environments」的 Secrets 页、仓库建到了别的账号下、
> 或组织级未授权。逐个排除后再跑一次空提交触发。

## 7. 验收清单

线上（任意机器）：

```powershell
curl.exe -I https://www.aiexpclub.com/
curl.exe -I https://www.aiexpclub.com/submit/
curl.exe -I https://www.aiexpclub.com/skills/aiexpclubskills/SKILL.md
curl.exe -I https://www.aiexpclub.com/shares/     # 应该是 404
curl.exe https://www.aiexpclub.com/skills/index.json   # 里面应有 aiexpclubskills
```

发布页与安全头（任取一期内容）：

```powershell
curl.exe -I https://www.aiexpclub.com/projects/<slug>/
# 200，且带 content-security-policy: sandbox ... allow-popups
```

浏览器层（大陆手机 + 微信内置浏览器各走一遍）：

1. `/submit/` 能看到给 AI 的提示词和「发邮件」按钮，页面**没有任何表单或上传**。
2. `/skills/aiexpclubskills/` 能打开，页脚能下载原始 `SKILL.md`。
3. 跑一次 `npm run accept -- <样例.zip>`，确认解包、落点、体积、上线地址打印正确；重复跑同一条会被拒绝。
   同时确认 `dist/projects/<slug>/` 里素材也跟着进产物了。
4. push 后 Actions 里 `verify` 绿、`deploy` 绿，线上新内容出现，且响应头带 CSP `sandbox`。

## 8. 出问题时

- **`deploy` 报缺配置**：第 6 节两个值没配到「本仓库的 Actions secrets / variables」。不要在别处建。
- **push 了但线上没变**：先看 Actions 的 `deploy` 是 skipped 还是 failed；再看控制台 Git 管理是否又挂上了仓库。
- **绑域名后大陆打不开**：确认加速区域是海外、用的是自定义域而不是 `*.edgeone.app` 默认域。
- **新内容不在列表里**：`accept` 只负责落文件，列表要重新构建才有；确认 commit 推上去了。
- **发布页图片全裂**：先看响应头里 `img-src` 有没有带上站点自己的域名；`sandbox` 页面下写 `'self'`
  在部分浏览器不生效，所以头里写的是 `https://www.aiexpclub.com`。再确认素材确实跟着文件夹进了仓库
  （`accept` 会在收稿时核对，构建期只在日志里警告）。
- **发布页样式全丢**：`default-src 'none'` 只允许站内资源与内联样式，说明那份 HTML 引了外站 CSS。
  让成员把样式下载进 `assets/`，而不是放宽头。
- **要回滚**：每次发布是一次 commit，`git revert <commit>` 推上去，CI 会重新部署回上一版。
