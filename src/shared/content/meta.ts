/**
 * 投稿内容元数据的唯一校验入口。
 *
 * 这份规则同时被三处使用，任何一处改动都必须只改这里：
 * - 构建期扫描：`src/features/monthly/lib/monthly.ts`（把 `public/monthly/*.html` 读成列表）
 * - 上传接口：`cloud-functions/api/[[default]].js`（收稿时立刻校验，失败回执到具体字段）
 * - 文档：`src/features/skills/packages/aiexpclub-monthly-report/SKILL.md`（只描述、不定义规则）
 *
 * 约束：这个模块必须是纯函数、零依赖、不使用任何 Node API，
 * 因为构建期（Node）和边缘函数（V8 / Node Functions）都要能加载它。
 */

/** 元数据块的 id，写在 HTML 的 `<head>` 里，站点按它解析。 */
export const MONTHLY_META_ID = 'aiexpclub-monthly';

/** 允许的出刊类型。 */
export const MONTHLY_KINDS = ['月报', '周报', '日报'] as const;

export type MonthlyKind = (typeof MONTHLY_KINDS)[number];

/** 字段长度与体积约束：上传时严格校验，构建期只做宽松校验。 */
export const META_LIMITS = {
  /** 标题最短字数（中文按字计） */
  titleMin: 8,
  /** 标题最长字数 */
  titleMax: 60,
  /** 摘要最短字数 */
  summaryMin: 60,
  /** 摘要最长字数 */
  summaryMax: 120,
  /** 单份 HTML 体积上限，单位字节（EdgeOne Node Functions 的 body 上限是 6MB，留出余量） */
  maxHtmlBytes: 5 * 1024 * 1024,
  /** 本期看点最多条数 */
  maxHighlights: 5,
  /** 主题标签最多条数 */
  maxTags: 8,
} as const;

/** 一份合规的月报元数据。 */
export interface MonthlyMeta {
  /** 期号，三位数字字符串，例如 "001" */
  issue: string;
  /** 出刊类型 */
  kind: MonthlyKind;
  /** 发布日，YYYY-MM-DD */
  date: string;
  /** 覆盖区间，例如「2026-12-01 ~ 2026-12-31」 */
  period?: string;
  /** 标题，必须与正文唯一的 <h1> 完全一致 */
  title: string;
  /** 摘要，60–120 字 */
  summary: string;
  /** 执笔人，多人用「、」连接 */
  author?: string;
  /** 本期看点 */
  highlights?: string[];
  /** 主题标签 */
  tags?: string[];
}

/** 一条具体的校验失败，`field` 用于回执邮件里指名道姓。 */
export interface MetaIssue {
  field: string;
  message: string;
}

export type MetaResult = { ok: true; value: MonthlyMeta } | { ok: false; issues: MetaIssue[] };

/** 元数据块的匹配规则：id 固定，属性顺序不限。 */
const META_PATTERN = new RegExp(
  `<script[^>]*\\bid=["']${MONTHLY_META_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`,
  'i',
);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISSUE_PATTERN = /^\d{3}$/;

/** 把任意值收敛成去空白后的字符串；不是字符串/数字就返回 undefined。 */
function text(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number') return String(value);
  return undefined;
}

/** 把任意值收敛成字符串数组；空数组视为未提供。 */
function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.map(text).filter((item): item is string => Boolean(item));
  return items.length > 0 ? items : undefined;
}

/** 按字符计数（`Array.from` 能把 emoji 之类算成一个字）。 */
export function charLength(value: string): number {
  return Array.from(value).length;
}

/** 判断是否是真实存在的日历日期，比如 2026-02-30 要判失败。 */
export function isCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * 从 HTML 里取出元数据块的原始 JSON。
 * 取不到或不是合法 JSON 时返回 `error`，由调用方决定是跳过还是拒绝。
 */
export function readMonthlyMetaBlock(
  html: string,
): { raw: unknown; error?: undefined } | { raw?: undefined; error: string } {
  const matched = html.match(META_PATTERN);
  if (!matched) {
    return { error: `缺少 <script id="${MONTHLY_META_ID}"> 元数据块` };
  }
  try {
    return { raw: JSON.parse(matched[1]) as unknown };
  } catch (error) {
    return { error: `元数据块不是合法 JSON：${String(error)}` };
  }
}

/** 校验元数据对象本身。所有问题一次性返回，便于回执里逐条列出。 */
export function validateMonthlyMeta(raw: unknown): MetaResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, issues: [{ field: 'meta', message: '元数据必须是一个 JSON 对象' }] };
  }

  const record = raw as Record<string, unknown>;
  const issues: MetaIssue[] = [];

  const issue = text(record.issue);
  if (!issue) {
    issues.push({ field: 'issue', message: '缺少 issue（期号）' });
  } else if (!ISSUE_PATTERN.test(issue)) {
    issues.push({ field: 'issue', message: `issue "${issue}" 应为三位数字字符串，例如 "001"` });
  }

  const kind = text(record.kind);
  if (!kind) {
    issues.push({ field: 'kind', message: '缺少 kind（出刊类型）' });
  } else if (!MONTHLY_KINDS.includes(kind as MonthlyKind)) {
    issues.push({
      field: 'kind',
      message: `kind "${kind}" 只能是 ${MONTHLY_KINDS.join(' / ')} 之一`,
    });
  }

  const date = text(record.date);
  if (!date) {
    issues.push({ field: 'date', message: '缺少 date（发布日）' });
  } else if (!isCalendarDate(date)) {
    issues.push({ field: 'date', message: `date "${date}" 应为真实存在的 YYYY-MM-DD 日期` });
  }

  const title = text(record.title);
  if (!title) {
    issues.push({ field: 'title', message: '缺少 title（标题）' });
  } else {
    const length = charLength(title);
    if (length < META_LIMITS.titleMin || length > META_LIMITS.titleMax) {
      issues.push({
        field: 'title',
        message: `title 长度 ${length} 字，应控制在 ${META_LIMITS.titleMin}–${META_LIMITS.titleMax} 字`,
      });
    }
  }

  const summary = text(record.summary);
  if (!summary) {
    issues.push({ field: 'summary', message: '缺少 summary（摘要）' });
  } else {
    const length = charLength(summary);
    if (length < META_LIMITS.summaryMin || length > META_LIMITS.summaryMax) {
      issues.push({
        field: 'summary',
        message: `summary 长度 ${length} 字，应控制在 ${META_LIMITS.summaryMin}–${META_LIMITS.summaryMax} 字`,
      });
    }
  }

  const period = text(record.period);
  if (period && !period.includes('~')) {
    issues.push({ field: 'period', message: `period "${period}" 应写成「起始 ~ 结束」` });
  }

  const highlights = stringList(record.highlights);
  if (highlights && highlights.length > META_LIMITS.maxHighlights) {
    issues.push({
      field: 'highlights',
      message: `highlights 最多 ${META_LIMITS.maxHighlights} 条，当前 ${highlights.length} 条`,
    });
  }

  const tags = stringList(record.tags);
  if (tags && tags.length > META_LIMITS.maxTags) {
    issues.push({
      field: 'tags',
      message: `tags 最多 ${META_LIMITS.maxTags} 个，当前 ${tags.length} 个`,
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return {
    ok: true,
    value: {
      issue: issue as string,
      kind: kind as MonthlyKind,
      date: date as string,
      period,
      title: title as string,
      summary: summary as string,
      author: text(record.author),
      highlights,
      tags,
    },
  };
}

/** 取出正文第一个 `<h1>` 的文字（去掉标签、压缩空白）。 */
export function extractFirstH1(html: string): string | undefined {
  const matched = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!matched) return undefined;
  return matched[1]
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 扫描外部资源引用。投稿要求单文件、图片走 base64，
 * 所以任何指向外部的 CSS / JS / 图片 / 字体都算违规。
 */
export function findExternalRefs(html: string): string[] {
  const patterns: RegExp[] = [
    /<script[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
    /<link[^>]*\bhref\s*=\s*["']([^"']+)["']/gi,
    /<(?:img|source|iframe|video|audio)[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
    /@import\s+(?:url\()?["']([^"']+)["']/gi,
    /url\(\s*["']?(https?:\/\/[^"')]+)["']?\s*\)/gi,
  ];

  const found = new Set<string>();
  for (const pattern of patterns) {
    for (const matched of html.matchAll(pattern)) {
      const value = matched[1]?.trim();
      if (!value) continue;
      if (/^(data:|#|mailto:|tel:)/i.test(value)) continue;
      found.add(value);
    }
  }
  return [...found];
}

export interface DocumentCheckOptions {
  /**
   * 严格模式：额外校验文件体积、外部引用、`<h1>` 与 title 一致性。
   * 构建期用宽松模式（只认元数据，避免旧文件让构建失败），
   * 上传接口用严格模式（收稿即拒绝，回执里说清是哪一条）。
   */
  strict?: boolean;
  /** 已知的文件字节数，仅严格模式使用 */
  bytes?: number;
}

/** 把「元数据 + 正文」当成一份完整投稿来校验。 */
export function validateMonthlyDocument(
  html: string,
  options: DocumentCheckOptions = {},
): MetaResult & { externalRefs?: string[] } {
  const { strict = false, bytes } = options;

  if (strict && typeof bytes === 'number' && bytes > META_LIMITS.maxHtmlBytes) {
    return {
      ok: false,
      issues: [
        {
          field: 'file',
          message: `文件 ${(bytes / 1024 / 1024).toFixed(1)}MB，超过上限 ${(
            META_LIMITS.maxHtmlBytes /
            1024 /
            1024
          ).toFixed(0)}MB`,
        },
      ],
    };
  }

  const block = readMonthlyMetaBlock(html);
  if (block.error) return { ok: false, issues: [{ field: 'meta', message: block.error }] };

  const result = validateMonthlyMeta(block.raw);
  if (!result.ok) return result;

  const issues: MetaIssue[] = [];
  const h1 = extractFirstH1(html);
  if (!h1) {
    issues.push({ field: 'h1', message: '正文缺少 <h1>' });
  } else if (h1 !== result.value.title) {
    issues.push({
      field: 'h1',
      message: `正文 <h1>「${h1}」与 title「${result.value.title}」不一致`,
    });
  }

  const externalRefs = strict ? findExternalRefs(html) : [];
  if (externalRefs.length > 0) {
    issues.push({
      field: 'externalRefs',
      message: `引用了 ${externalRefs.length} 处外部资源，请改为内联或 base64：${externalRefs
        .slice(0, 5)
        .join('、')}`,
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return { ok: true, value: result.value, externalRefs };
}

/** 期号对应的公开文件名，规则与 SKILL.md 里的命名约定一致。 */
export function monthlyFileName(issue: string): string {
  return `monthly-${issue}.html`;
}
