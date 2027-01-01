/**
 * 页面正文的数据结构（店内容约定）。
 *
 * 凡是「一段一段的文字」都放进 JSON（`data/*.json`），用这里的块结构描述，
 * 再由 `@/shared/ui/RichText.astro` 统一渲染。这样改文案只改数据，模板不动；
 * `scripts/check-content.mjs` 会拦住往 `.astro` 里直接写长段落的做法。
 *
 * 块类型：
 * - `p`：段落，`html` 可含 `<a>` / `<strong>` / `<code>` 等行内标签；
 * - `ul`：无序列表，`items` 每项是一条（同样允许行内标签）；
 * - `ol`：有序列表，结构同 `ul`，渲染成带序号（1. 2. 3.）的列表。
 *
 * `html` 由仓库自己维护，不来自用户输入，渲染时按 HTML 直接输出。
 */
export interface ContentBlock {
  type: 'p' | 'ul' | 'ol';
  html?: string;
  items?: string[];
}

/** 校验一组块数据；写坏了就带着出处报错，而不是渲染出一片空白 */
export function assertContentBlocks(
  blocks: unknown,
  source: string,
): asserts blocks is ContentBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    throw new Error(`${source}: blocks 必须是非空数组`);
  }

  blocks.forEach((block, index) => {
    const at = `${source}: 第 ${index + 1} 个块`;
    if (typeof block !== 'object' || block === null) throw new Error(`${at} 不是对象`);
    const { type, html, items } = block as ContentBlock;
    if (type !== 'p' && type !== 'ul' && type !== 'ol') {
      throw new Error(`${at} 的 type 只能是 "p"、"ul" 或 "ol"`);
    }
    if (type === 'p' && typeof html !== 'string') throw new Error(`${at} 缺少 html`);
    if (
      (type === 'ul' || type === 'ol') &&
      (!Array.isArray(items) || items.some((item) => typeof item !== 'string'))
    ) {
      throw new Error(`${at} 的 items 必须是字符串数组`);
    }
  });
}
