# 内容数据规范

站点的「内容」和「排版」必须是两份东西：改一段文案、加一条公告、加一个项目，都只改数据文件，不碰模板。这条规则由一个检查脚本强制（见文末），违反直接失败。

## 文案与列表分别放哪

| 内容                           | 放哪                                                         | 谁读它                              |
| ------------------------------ | ------------------------------------------------------------ | ----------------------------------- |
| 页面标题、说明、空态、按钮文字 | `src/features/<name>/lib/copy.ts`                            | 该功能的组件                        |
| 多段正文（关于、公告）         | `src/features/<name>/data/*.json`                            | 该功能的 `lib/*.ts`                 |
| 条目列表（月报、项目）         | `public/monthly/*.html`、`public/projects/<slug>/index.html` | `lib/monthly.ts`、`lib/projects.ts` |
| 全站级信息（品牌、邮箱、导航） | `src/shared/config/site.ts`                                  | 各层                                |

> 成员分享已不再自建板块（页面与 `public/shares/` 扫描都已移除），内容统一并进 ima 知识库，
> 首页「栏目介绍」按 `siteConfig.external.imaKnowledge` 渲染这一行站外入口（留空时整行保留但不可点击，提示「链接待补」）。

约定：

- 组件里只出现 `{COPY.title}` 这种引用，**不出现整句中文**。
- 数据文件自己校验：写坏了构建期抛错并指到文件（见 `src/features/notice/lib/notices.ts`），不要静默渲染成空白。
- 列表一律「数据 + `map`」，不要在模板里手抄第二份。

## 多段正文：块结构

`data/*.json` 用统一的块结构描述正文，由 `@/shared/ui/RichText.astro` 渲染：

```json
{
  "title": "关于 AIExpClub",
  "blocks": [
    { "type": "p", "html": "段落，可含 <a href=\"/join/\">链接</a> 或 <strong>加粗</strong>" },
    { "type": "ul", "items": ["第一条", "第二条"] },
    { "type": "ol", "items": ["第一步", "第二步"] }
  ]
}
```

块里的 `html` 由仓库自己维护，不来自用户输入，渲染时按 HTML 输出（`set:html`）。

## 检查脚本

```bash
npm run check:content   # 只跑内容检查
npm run check           # 全套门禁（架构 + 内容 + 格式 + 测试 + 类型）
```

`scripts/check-content.mjs` 扫描 `src/**/*.astro`，两条规则：

1. **`content/copy-in-component`**：组件里出现 ≥ 30 个中文字的静态文本，或 frontmatter 里出现同样长的中文字符串常量。文案应移到 `lib/copy.ts` 或 `data/*.json`。
2. **`content/handwritten-list`**：同一个组件里出现 ≥ 2 个条目容器（`<article>` 或 `class="…-item"` / `…-card"`）。列表应来自数据 + `map` 渲染。

同一个脚本还会检查 `src/features/skills/packages/<name>/` 下的技能包（渐进披露护栏）：

- **`skill/missing-reference`**：`SKILL.md` 分流表引用了 `references/<file>.md`，但文件不存在。
- **`skill/orphan-reference`**：`references/` 里有文件没被分流表引用（绝对地址或 `references/<file>.md` 相对写法都算引用）。
- **`skill/reference-name` / `skill/empty-reference` / `skill/frontmatter-in-reference` / `skill/encoding` / `skill/reference-too-large`**：分节文件名不合规（只允许小写字母、数字、连字符）、空文件、误写 frontmatter、非 UTF-8、单份超过 32KB。

脚本会跳过 `<!-- -->` 注释、`<style>` / `<script>` 块和纯代码表达式，但**会检查三元分支等 JSX 里的静态文案**——空态最容易写死在那里。规则行为有单测兜底：`scripts/check-content.test.mjs`。

### 例外

确实属于「跟着组件走」的一两行提示，可以在同一行标注原因：

```astro
<p>正在确认身份…<!-- copy-inline-ok: 状态文案，随脚本切换 --></p>
```

只用于短提示。整段说明、列表条目请放数据里，不要用标注绕开。

## 正文排版只写在 RichText 里

`RichText` 渲染出 `<p>` / `<ul>` / `<ol>` / `<li>`，段落的字号、行高、段间距、加粗与链接样式都在这个组件里定义，页面不要再各自复制一份。差异用 CSS 变量传进去：

```astro
<div class="notice-item">
  <RichText blocks={notice.blocks} />
</div>

<style>
  .notice-item {
    --richtext-size: 14.5px;
    --richtext-leading: 1.85;
    --richtext-gap: 10px;
    --richtext-top: 10px; /* 与上方标题的间距 */
  }
</style>
```

两个坑（都踩过）：

- 正文块里的 `<strong>` / `<em>` / `<a>` 是通过 `set:html` 注入的，**不带调用方的作用域标记**，在页面里写 `.my-block strong { … }` 不会生效，这类样式只能放 RichText 内部（组件里用 `:global()` 选中）。
- 变量只在使用处给默认值（`var(--richtext-size, 15px)`）。如果在 `.rich-text` 上重新声明这些变量，会盖掉外层容器继承下来的取值。
