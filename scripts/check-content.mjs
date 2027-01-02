/**
 * 内容数据检查：拦住「把文案直接写进 .astro」的做法。
 *
 * 背景：正文、列表条目、说明文字都有各自的数据源（`data/*.json`、`lib/copy.ts`、
 * `public/**` 里的投稿 HTML）。一旦有人在组件里手写一段长文案或者手抄一份列表，
 * 下次改内容就得翻模板，站点会慢慢长出两套事实。
 *
 * 规则（违反即失败，退出码 1）：
 *  1. content/copy-in-component：`.astro` 里出现 ≥ MIN_COPY_CHARS 个中文字的静态文本，
 *     或 frontmatter 里出现同样长的中文字符串常量 → 应移到 `lib/copy.ts` / `data/*.json`。
 *  2. content/handwritten-list：同一个组件里出现 ≥ 2 个条目容器（`<article>` 或
 *     `class="…-item"` / `…-card"` 的元素）→ 列表条目应由数据 + `map` 渲染。
 *  3. skill/*：技能包渐进披露的护栏。`packages/<name>/SKILL.md` 分流表引用的每个
 *     `references/*.md` 都存在、每个分节文件都被引用，且分节非空、无 frontmatter、
 *     UTF-8、文件名合法、单份 ≤ REFERENCE_MAX_BYTES。改文件名忘了改分流表就会在这里失败。
 *
 * 允许的例外：在该行（或该文本所在行）写 `<!-- copy-inline-ok: 原因 -->`。
 * 只用于「本来就该跟着组件走」的一两行提示，长段落与列表请老老实实放数据里。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SRC_DIR = path.join(process.cwd(), 'src');
const SKILL_PACKAGES_DIR = path.join(SRC_DIR, 'features', 'skills', 'packages');
const MIN_COPY_CHARS = 30;
const MARKER = 'copy-inline-ok';
const REFERENCE_MAX_BYTES = 32 * 1024;
const REFERENCE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
/** SKILL.md 里指向分节原文的链接：绝对地址或相对路径 references/<file>.md 都算引用 */
const REFERENCE_URL = /https?:\/\/\S*?\/skills\/([a-z0-9-]+)\/references\/([A-Za-z0-9._-]+\.md)/g;
const REFERENCE_PATH = /(?<![\w./-])references\/([A-Za-z0-9._-]+\.md)/g;

const CJK = /[\u4e00-\u9fff]/g;

/** 中文字数（不算标点、空白、英文） */
export function cjkCount(text) {
  return (text.match(CJK) ?? []).length;
}

/** 取掉 frontmatter，返回正文与它在原文件里的起始行 */
function splitFrontmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return { frontmatter: '', body: source, bodyStart: 1 };
  return {
    frontmatter: match[1],
    body: source.slice(match[0].length),
    bodyStart: match[0].split('\n').length,
  };
}

/**
 * 把组件正文变成「只剩静态文本」的字符串：
 * 注释、style/script、纯代码表达式都抹掉；含 JSX 的表达式保留内部内容（空态就在里面）。
 * 抹掉的位置用空格占位，行号保持不变。
 */
export function stripToText(body) {
  const withoutComments = body
    .replace(/<!--[\s\S]*?-->/g, (comment) => ' '.repeat(comment.length))
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => ' '.repeat(comment.length))
    .replace(/<style[\s\S]*?<\/style>/g, (block) => ' '.repeat(block.length))
    .replace(/<script[\s\S]*?<\/script>/g, (block) => ' '.repeat(block.length));

  let out = '';
  let depth = 0;
  let start = -1;
  let quote = null;

  for (let i = 0; i < withoutComments.length; i += 1) {
    const char = withoutComments[i];

    if (depth === 0) {
      if (char === '{') {
        depth = 1;
        start = i;
        out += ' ';
        continue;
      }
      out += char;
      continue;
    }

    if (quote) {
      if (char === '\\') i += 1;
      else if (char === quote) quote = null;
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }

    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) {
        const inner = withoutComments.slice(start + 1, i);
        // JSX 分支里的静态文本还要查：只去掉花括号；纯代码整段丢弃
        out += inner.includes('<') ? inner : ' '.repeat(inner.length);
      }
    }
  }

  return out;
}

/** 文本节点：`>文本<` 之间、不含标签的部分 */
export function textNodes(body) {
  const text = stripToText(body);
  const nodes = [];
  for (const match of text.matchAll(/>([^<>]*)</g)) {
    const value = match[1].replace(/\s+/g, ' ').trim();
    if (!value) continue;
    nodes.push({ text: value, offset: match.index });
  }
  return nodes;
}

/** frontmatter 里的中文字符串常量（防止把文案挪进组件里的 const 绕过检查） */
function frontmatterStrings(frontmatter) {
  const found = [];
  for (const match of frontmatter.matchAll(/(['"`])((?:\\.|(?!\1)[\s\S])*?)\1/g)) {
    const value = match[2];
    if (cjkCount(value) >= MIN_COPY_CHARS) found.push({ value, offset: match.index });
  }
  return found;
}

function lineOf(source, offset) {
  return (source.slice(0, offset).match(/\n/g) ?? []).length + 1;
}

function hasMarker(source, fromLine, toLine) {
  const lines = source.split('\n');
  for (let line = fromLine; line <= toLine; line += 1) {
    if ((lines[line - 1] ?? '').includes(MARKER)) return true;
  }
  return false;
}

/** 手写列表：同一个文件里重复出现条目容器 */
function handwrittenLists(body) {
  const articles = (body.match(/<article[\s>]/g) ?? []).length;
  const items = (body.match(/class="(?:[^"]*\s)?[\w-]+-(?:item|card)"/g) ?? []).length;
  return { articles, items };
}

export function checkSource(source, file) {
  const problems = [];
  const { frontmatter, body, bodyStart } = splitFrontmatter(source);
  const rel = path.relative(process.cwd(), file).replaceAll('\\', '/');

  for (const node of textNodes(body)) {
    if (cjkCount(node.text) < MIN_COPY_CHARS) continue;
    const line = bodyStart + lineOf(body, node.offset) - 1;
    if (hasMarker(source, line, line + 2)) continue;
    problems.push({
      rule: 'content/copy-in-component',
      file: rel,
      line,
      message: `组件里写死了 ${cjkCount(node.text)} 字的正文：「${node.text.slice(0, 24)}…」。文案请移到 features/<name>/lib/copy.ts 或 data/*.json，模板只负责排版。`,
    });
  }

  for (const item of frontmatterStrings(frontmatter)) {
    const line = lineOf(source, frontmatter.indexOf(item.value));
    if (hasMarker(source, line, line + 2)) continue;
    problems.push({
      rule: 'content/copy-in-component',
      file: rel,
      line,
      message: `frontmatter 里有 ${cjkCount(item.value)} 字的中文字符串常量。文案请移到 features/<name>/lib/copy.ts 或 data/*.json。`,
    });
  }

  const { articles, items } = handwrittenLists(body);
  if (articles >= 2) {
    problems.push({
      rule: 'content/handwritten-list',
      file: rel,
      line: 1,
      message: `组件里手写了 ${articles} 个 <article> 条目。列表应来自数据（data/*.json 或 public/ 扫描），用一个 map 渲染。`,
    });
  } else if (items >= 2) {
    problems.push({
      rule: 'content/handwritten-list',
      file: rel,
      line: 1,
      message: `组件里手写了 ${items} 个 -item / -card 条目。列表应来自数据 + map 渲染。`,
    });
  }

  return problems;
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith('.astro')) out.push(full);
  }
  return out;
}

/**
 * 技能包自检：校验 SKILL.md 分流表与 references/*.md 一一对应，并检查分节文件本身是否合格。
 * 返回 problems 数组（rule / file / line / message），与 checkSource 的结构一致。
 */
export function checkSkillPackages(packagesDir = SKILL_PACKAGES_DIR) {
  const problems = [];
  if (!fs.existsSync(packagesDir)) return problems;
  const rel = (file) => path.relative(process.cwd(), file).replaceAll('\\', '/');

  for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const name = entry.name;
    const skillFile = path.join(packagesDir, name, 'SKILL.md');
    if (!fs.existsSync(skillFile)) continue;
    const source = fs.readFileSync(skillFile, 'utf8');

    const linked = new Set();
    for (const match of source.matchAll(REFERENCE_URL)) {
      if (match[1] === name) linked.add(match[2]);
    }
    for (const match of source.matchAll(REFERENCE_PATH)) linked.add(match[1]);

    const dir = path.join(packagesDir, name, 'references');
    const files = fs.existsSync(dir)
      ? fs
          .readdirSync(dir, { withFileTypes: true })
          .filter((item) => item.isFile() && item.name.endsWith('.md'))
          .map((item) => item.name)
          .sort()
      : [];

    for (const file of files) {
      const full = path.join(dir, file);
      if (!REFERENCE_NAME.test(file)) {
        problems.push({
          rule: 'skill/reference-name',
          file: rel(full),
          line: 1,
          message: `分节文件名「${file}」不合规：只能用小写字母、数字与连字符，并以 .md 结尾。`,
        });
      }
      if (!linked.has(file)) {
        problems.push({
          rule: 'skill/orphan-reference',
          file: rel(full),
          line: 1,
          message: `这份分节没有被 ${name}/SKILL.md 的分流表引用。删掉它，或把地址补回分流表。`,
        });
      }
      const bytes = fs.statSync(full).size;
      const text = fs.readFileSync(full, 'utf8');
      if (!text.trim()) {
        problems.push({
          rule: 'skill/empty-reference',
          file: rel(full),
          line: 1,
          message: '分节文件是空的。',
        });
      } else if (/^---\r?\n/.test(text)) {
        problems.push({
          rule: 'skill/frontmatter-in-reference',
          file: rel(full),
          line: 1,
          message: '分节文件不要写 YAML frontmatter；frontmatter 只属于 SKILL.md 入口。',
        });
      }
      if (text.includes('\uFFFD')) {
        problems.push({
          rule: 'skill/encoding',
          file: rel(full),
          line: 1,
          message: '分节文件不是合法 UTF-8，请用 UTF-8 保存。',
        });
      }
      if (bytes > REFERENCE_MAX_BYTES) {
        problems.push({
          rule: 'skill/reference-too-large',
          file: rel(full),
          line: 1,
          message: `分节文件 ${bytes} 字节，超过上限 ${REFERENCE_MAX_BYTES} 字节；细节请再拆一份分节，别把整本书塞进来。`,
        });
      }
    }

    for (const file of [...linked].sort()) {
      if (!files.includes(file)) {
        problems.push({
          rule: 'skill/missing-reference',
          file: rel(skillFile),
          line: 1,
          message: `分流表引用了 references/${file}，但文件不存在。改过文件名就把分流表一起改，或把文件补回来。`,
        });
      }
    }
  }

  return problems;
}

function main() {
  const files = walk(SRC_DIR);
  const skillPackages = fs.existsSync(SKILL_PACKAGES_DIR)
    ? fs
        .readdirSync(SKILL_PACKAGES_DIR, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isDirectory() &&
            fs.existsSync(path.join(SKILL_PACKAGES_DIR, entry.name, 'SKILL.md')),
        ).length
    : 0;
  const problems = [
    ...files.flatMap((file) => checkSource(fs.readFileSync(file, 'utf8'), file)),
    ...checkSkillPackages(),
  ];

  if (problems.length === 0) {
    console.log(
      `Content check PASSED: ${files.length} 个 .astro 组件，无硬编码正文；${skillPackages} 个技能包，分节自洽。`,
    );
    return;
  }

  console.error(`Content check FAILED: ${problems.length} 处硬编码内容\n`);
  for (const problem of problems) {
    console.error(`  [${problem.rule}] ${problem.file}:${problem.line}`);
    console.error(`    ${problem.message}\n`);
  }
  console.error(
    '规范见 docs/content-data.md；确实该内联的短提示可以用 <!-- copy-inline-ok: 原因 --> 标注。',
  );
  process.exitCode = 1;
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedDirectly) main();
