# public/monthly

社群月报的每一期是一个独立的单文件 HTML，放这个目录。`/monthly/` 页面与 RSS 在构建时自动读出来排成一列，目录为空时显示空态。

## 文件命名

`monthly-<期号>.html`，期号三位数字，例如 `monthly-001.html`。期号唯一，同号文件会互相覆盖。站点目前只有月报这一种周期，周报 / 日报不再单独成文件。

## 每个文件必须带元数据块

放在 `<head>` 里，`id` 固定为 `aiexpclub-post`（站点按它解析，别改）：

```html
<script type="application/json" id="aiexpclub-post">
  {
    "kind": "monthly",
    "issue": "001",
    "date": "2026-12-31",
    "period": "2026-12-01 ~ 2026-12-31",
    "title": "把上下文压缩讲清楚，比换模型更省事",
    "summary": "这个月群里反复聊的是上下文管理与几个工具的真实成本……",
    "author": "yu",
    "highlights": ["三段式压缩的实际效果", "两个被高估的工具"],
    "tags": ["上下文", "工具评测"]
  }
</script>
```

- 必填：`kind`（固定 `monthly`）、`issue`、`date`（`YYYY-MM-DD`）、`title`（4–60 字）、`summary`（10–200 字）。
- 可选：`period`、`author`、`highlights`（最多 5 条）、`tags`（最多 8 个）、`avatar`（base64 data URL）。
- JSON 必须能被直接 parse：不加注释、不结尾逗号，字符串里不要出现未转义的换行或 `</script>`。

规则的唯一来源是 `src/shared/content/meta.ts`；字段说明见 [docs/submission-pipeline.md](../../docs/submission-pipeline.md) 第 4 节。月报由管理员发布，不开放成员投稿。

## 正文

- 只有一个 `<h1>`，与 `title` 逐字一致（不一致的文件在构建时会被跳过并打警告）。
- 单文件：CSS / JS / 图片全部内联，不引用外部域名或同目录文件。
- `<head>` 里有 `<meta charset="utf-8">`。
- 不要复制站点页头、页脚、logo、导航。

## 怎么放进仓库

用收稿命令，不要手抄进目录：

```powershell
npm run accept -- .\monthly-001.html
```

它跑一遍严格校验（与构建同一份规则），合格才落到 `public/monthly/monthly-001.html`；同名已存在会拒绝，确认要替换加 `--force`。

## 本地预览与订阅

- 文件放进来后刷新 `http://localhost:4321/monthly/` 即可看到这一期；新增文件不在 Vite 的模块图里，偶尔需要重启 dev server。
- 每一期自动进 RSS：`/monthly/feed.xml`（最多最近 20 期，标题形如「月报 001 · 你的标题」，描述用 `summary` + 执笔人），不需要额外填 feed 字段。
