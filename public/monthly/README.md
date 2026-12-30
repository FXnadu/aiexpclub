# public/monthly

社群月报（偶尔也会有周报、日报）的当期 HTML 都放这里。每个 `.html` 就是一期，`/monthly/` 页面会自动读出来排成一列。

## 文件命名

- 月报：`monthly-001.html`
- 周报：`weekly-001.html`
- 日报：`daily-2026-12-29.html`

期号唯一，同号文件会互相覆盖。

## 每个文件必须带元数据块

放在 `<head>` 里，`id` 原样保留：

```html
<script type="application/json" id="aiexpclub-monthly">
  {
    "issue": "001",
    "kind": "月报",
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

必填：`issue`、`kind`（月报 / 周报 / 日报）、`date`（YYYY-MM-DD）、`title`、`summary`。
推荐：`period`、`author`、`highlights`、`tags`。

缺字段、`kind` 不在三种之内、`date` 不是 `YYYY-MM-DD`、JSON 解析失败的文件会被跳过，构建时在终端打一条 `monthly:` 开头的警告，不会让整站构建失败。

## 正文

- 只有一个 `<h1>`，与 `title` 一致
- 单文件、内联 CSS，不引用外部 CSS / JS / 图片 / 字体
- 不要复制站点页头、页脚、logo、导航
- 窄屏可读

完整规范见 Skill：`/skills/aiexpclub-monthly-report/`（原文 `/skills/aiexpclub-monthly-report/SKILL.md`）。

## 本地预览

文件放进来后刷新 `http://localhost:4321/monthly/` 即可看到这一期；线上需要重新构建。新增文件不在 Vite 的模块图里，偶尔需要重启 dev server 才会生效。

## 订阅

放进来的每一期都会自动进 RSS：`/monthly/feed.xml`（最多最近 20 期，标题用「月报 001 · 你的标题」，描述用 `summary` + 执笔人）。不需要额外填 feed 字段。
