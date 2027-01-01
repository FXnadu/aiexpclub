/**
 * 「EEEEE」这一页的文案：条目在 `data/philosophy.json`，改字只改 JSON。
 *
 * 这一页是把关于页那句理念拆开讲：每个 E 一段，配一张自己的图。
 * 图标本身是 `icons/*.svg`，各自带一点循环动作，这里只管数据与校验。
 */
import { assertContentBlocks, type ContentBlock } from '@/shared/content/blocks';
import raw from '../data/philosophy.json';

/** 五个图标的固定顺序，也用来校验 key 有没有写错 */
const ICON_KEYS = ['explore', 'experiment', 'exposition', 'experience', 'expert'] as const;

export type ExpIconKey = (typeof ICON_KEYS)[number];

export interface PhilosophyItem {
  /** 对应哪张图标 */
  key: ExpIconKey;
  /** 英文名，如 Explore */
  letter: string;
  /** 中文名，如 探索 AI */
  gloss: string;
  /** 这一环的解说 */
  blocks: readonly ContentBlock[];
}

export interface PhilosophyCta {
  /** 一句招呼 */
  title: string;
  /** 补充说明 */
  note: string;
  /** 按钮文字 */
  label: string;
  /** 按钮指向，站内路径 */
  href: string;
}

export interface PhilosophyCopy {
  eyebrow: string;
  title: string;
  items: readonly PhilosophyItem[];
  /** 页脚的行动入口 */
  cta: PhilosophyCta;
}

const source = 'src/features/philosophy/data/philosophy.json';

function isIconKey(value: unknown): value is ExpIconKey {
  return typeof value === 'string' && (ICON_KEYS as readonly string[]).includes(value);
}

const copy = raw as PhilosophyCopy;

if (typeof copy.eyebrow !== 'string' || typeof copy.title !== 'string') {
  throw new Error(`${source}: 缺少 eyebrow 或 title`);
}
if (typeof copy.cta !== 'object' || copy.cta === null) {
  throw new Error(`${source}: 缺少 cta`);
}
(['title', 'note', 'label', 'href'] as const).forEach((key) => {
  if (typeof copy.cta[key] !== 'string' || copy.cta[key].trim() === '') {
    throw new Error(`${source}: cta.${key} 必须是非空字符串`);
  }
});
if (!copy.cta.href.startsWith('/')) {
  throw new Error(`${source}: cta.href 应该是站内路径（以 / 开头）`);
}

if (!Array.isArray(copy.items) || copy.items.length !== ICON_KEYS.length) {
  throw new Error(`${source}: items 必须是 ${ICON_KEYS.length} 条`);
}

copy.items.forEach((item, index) => {
  const at = `${source}: items[${index}]`;
  if (!isIconKey(item.key)) {
    throw new Error(`${at}.key 只能是 ${ICON_KEYS.join(' / ')}`);
  }
  if (item.key !== ICON_KEYS[index]) {
    throw new Error(`${at}.key 应为 ${ICON_KEYS[index]}，顺序要和理念一致`);
  }
  if (typeof item.letter !== 'string' || typeof item.gloss !== 'string') {
    throw new Error(`${at}: 需要 letter 与 gloss`);
  }
  assertContentBlocks(item.blocks, at);
});

export const PHILOSOPHY: PhilosophyCopy = copy;
export { ICON_KEYS };
