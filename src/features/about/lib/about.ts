/**
 * 「关于」正文数据：收在 `data/about.json`，改文案只改 JSON。
 * 关于页和首页的「关于」区块共用这一份，两处不会各写各的。
 *
 * 结构分三段，中间那段是 5 个 E 的图示数据：
 * - `lead`：我们是谁，图示上方的话；
 * - `philosophy`：理念陈述句 + 前四个 E（行动）+ 第五个 E（结果）；
 * - `body`：图示之后的话。图示夹在中间，所以不能只用一个 blocks 数组。
 */
import { assertContentBlocks, type ContentBlock } from '@/shared/content/blocks';
import raw from '../data/about.json';

export interface ExpStep {
  /** 英文关键词，如 Explore */
  letter: string;
  /** 中文说明，如 探索 AI */
  gloss: string;
}

export interface AboutPhilosophy {
  /** 理念陈述句：一句话把 5 个 E 说出来，图示只做解释，不再重复这句 */
  creed: string;
  /** 前四个 E：都是行动，按顺序递进 */
  steps: readonly ExpStep[];
  /** 第五个 E：前四个的结果 */
  result: ExpStep;
}

export interface AboutCopy {
  title: string;
  lead: readonly ContentBlock[];
  philosophy: AboutPhilosophy;
  body: readonly ContentBlock[];
}

const source = 'src/features/about/data/about.json';

function assertStep(value: unknown, at: string): asserts value is ExpStep {
  const step = value as ExpStep | undefined;
  if (!step || typeof step.letter !== 'string' || typeof step.gloss !== 'string') {
    throw new Error(`${at}: 需要 letter 与 gloss`);
  }
}

if (typeof raw.title !== 'string' || raw.title.trim() === '') {
  throw new Error(`${source}: 缺少 title`);
}
assertContentBlocks(raw.lead, `${source}: lead`);

// body 是关于页独有的正文：这里有什么、怎么参与、边界与收件地址。
// 首页那块只有摘要，不渲染 body；群规、自我介绍格式、活动说明这类内容仍归公告页，不在这里重复。
// 允许为空：只写「我们是谁」和 5 个 E 时，关于页照样能出。
const body = raw.body as ContentBlock[];
if (body.length > 0) {
  assertContentBlocks(body, `${source}: body`);
}

const philosophy = raw.philosophy as AboutPhilosophy | undefined;
if (!philosophy || typeof philosophy.creed !== 'string' || philosophy.creed.trim() === '') {
  throw new Error(`${source}: philosophy 缺少 creed`);
}
if (!Array.isArray(philosophy.steps) || philosophy.steps.length === 0) {
  throw new Error(`${source}: philosophy.steps 不能为空`);
}
philosophy.steps.forEach((step, index) => assertStep(step, `${source}: steps[${index}]`));
assertStep(philosophy.result, `${source}: result`);

export const ABOUT: AboutCopy = {
  title: raw.title,
  lead: raw.lead,
  philosophy,
  body,
};
