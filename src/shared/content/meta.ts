/**
 * 投稿内容元数据的唯一校验入口。
 *
 * 这份规则同时被四处使用，任何一处改动都必须只改这里：
 * - 构建期扫描：`src/features/monthly/lib/monthly.ts`、`shares/lib/shares.ts`、`projects/lib/projects.ts`
 * - 上传接口：`cloud-functions/api/[[default]].js`（收稿时立刻校验，失败回执到具体字段）
 * - 投稿页预检：`src/features/submit/components/SubmitPage.astro`
 * - 文档：`src/features/skills/packages/aiexpclub-post/SKILL.md`（只描述、不定义规则）
 *
 * 约束：这个模块必须是纯函数、零依赖、不使用任何 Node API，
 * 因为构建期（Node）和边缘函数（V8 / Node Functions）和浏览器端都要能加载它。
 */

/** 元数据块的 id，写在 HTML 的 `<head>` 里，站点按它解析。 */
export const POST_META_ID = 'aiexpclub-post';

/** 投稿类型。成员只能投 share / project；monthly 只给管理员。 */
export const POST_KINDS = ['monthly', 'share', 'project'] as const;

export type PostKind = (typeof POST_KINDS)[number];

/** 成员可投的类型，投稿页与接口都按这个列表拦 */
export const MEMBER_KINDS: readonly PostKind[] = ['share', 'project'];

/** 中文标签：后台、邮件、列表页共用 */
export const KIND_LABEL: Record<PostKind, string> = {
  monthly: '月报',
  share: '成员分享',
  project: '成员项目',
};

/** slug 允许的字符：小写字母、数字、连字符；用于目录名与 URL */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 字段长度与体积约束：上传时严格校验，构建期只做宽松校验。 */
export const META_LIMITS = {
  /** 标题最短字数（中文按字计） */
  titleMin: 4,
  /** 标题最长字数 */
  titleMax: 60,
  /** 摘要最短字数 */
  summaryMin: 10,
  /** 摘要最长字数 */
  summaryMax: 200,
  /** 单份 HTML 体积上限，单位字节（EdgeOne Node Functions 的 body 上限是 6MB，留出余量） */
  maxHtmlBytes: 5 * 1024 * 1024,
  /** 压缩包体积上限（Blob 直传，不经函数体，可以给大一些；发布时服务端解压） */
  maxZipBytes: 20 * 1024 * 1024,
  /** 本期看点最多条数 */
  maxHighlights: 5,
  /** 主题标签最多条数 */
  maxTags: 8,
  /** 解压后单个文件体积上限 */
  maxEntryBytes: 5 * 1024 * 1024,
  /** 解压后文件总数上限 */
  maxEntries: 60,
} as const;

/**
 * 一份合规的投稿元数据。
 * 三种类型共用同一组字段，按 kind 取用：
 * - monthly：issue / date 必填，period / highlights 可选
 * - share / project：slug 可选（服务端会补），tags 可选
 */
export interface PostMeta {
  /** 投稿类型 */
  kind: PostKind;
  /** 标题，月报要求与正文唯一的 <h1> 完全一致 */
  title: string;
  /** 摘要，10–200 字 */
  summary: string;
  /** 作者（分享/项目）或执笔人（月报，多人用「、」连接） */
  author?: string;
  /** 目录名，也是发布路径的一部分：/shares/<slug>.html 或 /projects/<slug>/ */
  slug?: string;
  /** 期号，三位数字字符串，例如 "001"（月报） */
  issue?: string;
  /** 覆盖区间，例如「2026-12-01 ~ 2026-12-31」（月报） */
  period?: string;
  /** 发布日，YYYY-MM-DD（月报） */
  date?: string;
  /** 本期看点（月报） */
  highlights?: string[];
  /** 主题标签 */
  tags?: string[];
  /**
   * 头像，可选。贡献者页用它渲染圆形头像；不给就用署名首字。
   * 压缩包里的相对路径（`./avatar.png`）发布后按目录解析；也可用 base64 data URL。
   */
  avatar?: string;
  /** 新成员投稿时前端会带上昵称，服务端建成员记录时用；发布后清掉 */
  name?: string;
}

/** 一条具体的校验失败，`field` 用于回执邮件里指名道姓。 */
export interface MetaIssue {
  field: string;
  message: string;
}

export type MetaResult = { ok: true; value: PostMeta } | { ok: false; issues: MetaIssue[] };

/** 元数据块的匹配规则：id 固定，属性顺序不限。 */
const META_PATTERN = new RegExp(
  `<script[^>]*\\bid=["']${POST_META_ID}["'][^>]*>([\\s\\S]*?)<\\/script>`,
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

/** 校验 slug 是否能安全地做目录名：小写字母、数字、连字符，且不以连字符开头结尾 */
export function isValidSlug(value: string): boolean {
  return value.length <= 64 && SLUG_PATTERN.test(value);
}

/** 由标题生成一个 slug：拉丁字符直接用，纯中文标题用稳定哈希兜底 */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  if (base.length >= 3) return base;
  let hash = 0;
  for (const char of title) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return `p-${hash.toString(36)}`;
}

/**
 * 从 HTML 里取出元数据块的原始 JSON。
 * 取不到或不是合法 JSON 时返回 `error`，由调用方决定是跳过还是拒绝。
 */
export function readPostMetaBlock(
  html: string,
): { raw: unknown; error?: undefined } | { raw?: undefined; error: string } {
  const matched = html.match(META_PATTERN);
  if (!matched) {
    return { error: `缺少 <script type="application/json" id="${POST_META_ID}"> 元数据块` };
  }
  try {
    return { raw: JSON.parse(matched[1]) as unknown };
  } catch (error) {
    return { error: `元数据块不是合法 JSON：${String(error)}` };
  }
}

/** 校验元数据对象本身。所有问题一次性返回，便于回执里逐条列出。 */
export function validatePostMeta(raw: unknown): MetaResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, issues: [{ field: 'meta', message: '元数据必须是一个 JSON 对象' }] };
  }

  const record = raw as Record<string, unknown>;
  const issues: MetaIssue[] = [];

  const kind = text(record.kind);
  if (!kind) {
    issues.push({ field: 'kind', message: '缺少 kind（投稿类型）' });
  } else if (!POST_KINDS.includes(kind as PostKind)) {
    issues.push({
      field: 'kind',
      message: `kind "${kind}" 只能是 ${POST_KINDS.join(' / ')} 之一`,
    });
  }
  const resolvedKind = kind as PostKind | undefined;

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

  const author = text(record.author);
  if (!author && resolvedKind !== 'monthly') {
    issues.push({ field: 'author', message: '缺少 author（作者/分享人）' });
  }

  // 月报专属字段
  const issue = text(record.issue);
  const date = text(record.date);
  if (resolvedKind === 'monthly') {
    if (!issue) {
      issues.push({ field: 'issue', message: '缺少 issue（期号）' });
    } else if (!ISSUE_PATTERN.test(issue)) {
      issues.push({ field: 'issue', message: `issue "${issue}" 应为三位数字字符串，例如 "001"` });
    }
    if (!date) {
      issues.push({ field: 'date', message: '缺少 date（发布日）' });
    } else if (!isCalendarDate(date)) {
      issues.push({ field: 'date', message: `date "${date}" 应为真实存在的 YYYY-MM-DD 日期` });
    }
  }

  const period = text(record.period);
  if (period && !period.includes('~')) {
    issues.push({ field: 'period', message: `period "${period}" 应写成「起始 ~ 结束」` });
  }

  const slug = text(record.slug);
  if (slug && !isValidSlug(slug)) {
    issues.push({
      field: 'slug',
      message: `slug "${slug}" 只能包含小写字母、数字和连字符，且不以连字符开头或结尾`,
    });
  }

  // 头像：只允许 data URL 或同目录相对路径，不允许外部域名
  const avatar = text(record.avatar);
  if (avatar) {
    if (/^data:image\//i.test(avatar)) {
      /* base64 内嵌，允许 */
    } else if (/^(https?:)?\/\//i.test(avatar) || avatar.startsWith('/') || avatar.includes('..')) {
      issues.push({
        field: 'avatar',
        message: `avatar "${avatar}" 不允许外部域名、绝对路径或父目录，请用压缩包内的相对路径或 base64`,
      });
    }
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
      kind: resolvedKind as PostKind,
      title: title as string,
      summary: summary as string,
      author,
      slug,
      issue,
      period,
      date,
      highlights,
      tags,
      avatar,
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
 * 扫描外部资源引用。
 *
 * 月报与分享要求单文件：任何指向外部的 CSS / JS / 图片 / 字体都算违规。
 * 项目类允许引用**同目录下的相对路径**（`./assets/x.png`、`images/y.css`），
 * 因为项目允许带素材目录；但外部域名一律禁止。
 */
export function findExternalRefs(
  html: string,
  options: { allowRelative?: boolean } = {},
): string[] {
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
      // 项目类：同目录相对路径是允许的；绝对路径 / 父目录 / 外部域名仍禁止
      if (options.allowRelative && !/^(https?:)?\/\//i.test(value) && !value.startsWith('/')) {
        if (!value.startsWith('..')) continue;
      }
      found.add(value);
    }
  }
  return [...found];
}

export interface DocumentCheckOptions {
  /**
   * 严格模式：额外校验文件体积、外链、`<h1>` 与 title 一致性。
   * 构建期用宽松模式（只认元数据，避免旧文件让构建失败），
   * 上传接口用严格模式（收稿即拒绝，回执里说清是哪一条）。
   */
  strict?: boolean;
  /** 已知的文件字节数，仅严格模式使用 */
  bytes?: number;
  /**
   * 外链策略：`single` 单文件（月报/分享），`relative` 允许同目录相对路径（项目）。
   * 默认按 meta.kind 决定，显式传入时覆盖。
   */
  links?: 'single' | 'relative';
}

/** 把「元数据 + 正文」当成一份完整投稿来校验。 */
export function validatePostDocument(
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

  const block = readPostMetaBlock(html);
  if (block.error) return { ok: false, issues: [{ field: 'meta', message: block.error }] };

  const result = validatePostMeta(block.raw);
  if (!result.ok) return result;

  const issues: MetaIssue[] = [];

  if (result.value.kind === 'monthly') {
    const h1 = extractFirstH1(html);
    if (!h1) {
      issues.push({ field: 'h1', message: '正文缺少 <h1>' });
    } else if (h1 !== result.value.title) {
      issues.push({
        field: 'h1',
        message: `正文 <h1>「${h1}」与 title「${result.value.title}」不一致`,
      });
    }
  }

  const allowRelative =
    (options.links ?? (result.value.kind === 'project' ? 'relative' : 'single')) === 'relative';
  const externalRefs = strict ? findExternalRefs(html, { allowRelative }) : [];
  if (externalRefs.length > 0) {
    issues.push({
      field: 'externalRefs',
      message: `引用了 ${externalRefs.length} 处不允许的资源（外部域名、绝对路径或父目录），请改为内联、base64或同目录相对路径：${externalRefs
        .slice(0, 5)
        .join('、')}`,
    });
  }

  if (issues.length > 0) return { ok: false, issues };

  return { ok: true, value: result.value, externalRefs };
}

/** 月报期号对应的公开文件名，规则与 SKILL.md 里的命名约定一致。 */
export function monthlyFileName(issue: string): string {
  return `monthly-${issue}.html`;
}

/**
 * 由元数据推出发布路径（相对站点根，不带前导斜杠）。
 * - monthly → public/monthly/monthly-<issue>.html
 * - share   → public/shares/slug.html
 * - project → public/projects/slug/index.html
 * 服务端发布时按它写入仓库；列表页按同一规则生成 href。
 */
export function publishPathOf(meta: PostMeta): { repoPath: string; publicPath: string } {
  const slug = meta.slug || slugify(meta.title);
  if (meta.kind === 'monthly') {
    const file = monthlyFileName(meta.issue ?? '000');
    return { repoPath: `public/monthly/${file}`, publicPath: `/monthly/${file}` };
  }
  if (meta.kind === 'share') {
    return { repoPath: `public/shares/${slug}.html`, publicPath: `/shares/${slug}.html` };
  }
  return {
    repoPath: `public/projects/${slug}/index.html`,
    publicPath: `/projects/${slug}/`,
  };
}
