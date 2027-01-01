import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { checkSource, cjkCount, textNodes } from './check-content.mjs';

const at = (rel) => path.join(process.cwd(), 'src', rel);
const astro = (template, frontmatter = '') => `---\n${frontmatter}\n---\n${template}\n`;
const rules = (source, rel = 'features/demo/components/Demo.astro') =>
  checkSource(source, at(rel)).map((problem) => problem.rule);

// 一段 30 字以上的中文，用来当「硬编码正文」的样本
const LONG = '社群月报每月把群里有价值的讨论与经验合订成一篇，方便没进群的人一次读完。';

test('中文字数只数汉字，不数标点和英文', () => {
  assert.equal(cjkCount('AIExpClub，冲突！'), 2);
  assert.equal(cjkCount(''), 0);
});

test('长段落写在组件里会报错', () => {
  assert.deepEqual(rules(astro(`<p>${LONG}</p>`)), ['content/copy-in-component']);
});

test('短提示（不足 30 字）不报错', () => {
  assert.deepEqual(rules(astro('<p>第一期正在整理。</p>')), []);
});

test('三元分支里的静态空态文案也会被查出来', () => {
  const source = astro('{items.length > 0 ? <ul></ul> : <p>' + LONG + '</p>}');
  assert.deepEqual(rules(source), ['content/copy-in-component']);
});

test('数据 + map 渲染的列表不报错', () => {
  const source = astro(
    '{notices.map((notice) => (\n  <article class="notice-item"><h2>{notice.title}</h2></article>\n))}',
  );
  assert.deepEqual(rules(source), []);
});

test('手写两个 article 条目会被判为硬编码列表', () => {
  const source = astro('<article><h2>甲</h2></article>\n<article><h2>乙</h2></article>');
  assert.deepEqual(rules(source), ['content/handwritten-list']);
});

test('手写多个 -item 条目同样报错', () => {
  const source = astro('<li class="share-item">甲</li>\n<li class="share-item">乙</li>');
  assert.deepEqual(rules(source), ['content/handwritten-list']);
});

test('frontmatter 里的长中文字符串常量也会被查出来', () => {
  const source = astro('<p>{lead}</p>', `const lead = '${LONG}';`);
  assert.deepEqual(rules(source), ['content/copy-in-component']);
});

test('style 里的中文注释不算正文', () => {
  const source = astro(`<p>ok</p>\n<style>\n/* ${LONG} */\n.p { color: red; }\n</style>`);
  assert.deepEqual(rules(source), []);
});

test('JSX 表达式里的注释不算正文', () => {
  const source = astro(
    `{(isMonthly) && (\n  /* ${LONG} */\n  <link rel="alternate" href="/m" />\n)}`,
  );
  assert.deepEqual(rules(source), []);
});

test('copy-inline-ok 标注可以放行一行内联文案', () => {
  const source = astro(`<p>${LONG}<!-- copy-inline-ok: 只在空态出现 --></p>`);
  assert.deepEqual(rules(source), []);
});

test('文本节点切分：标签之间的文字各自成段', () => {
  const nodes = textNodes('<p>甲</p><p>乙</p>');
  assert.deepEqual(
    nodes.map((node) => node.text),
    ['甲', '乙'],
  );
});
