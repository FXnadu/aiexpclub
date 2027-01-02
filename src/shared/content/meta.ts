/**
 * 投稿内容元数据的唯一校验入口。
 *
 * 这份规则同时被两处使用，任何一处改动都必须只改这里：
 * - 构建期扫描：`src/features/monthly/lib/monthly.ts`、`projects/lib/projects.ts`（不合格的跳过并打警告）
 * - 收稿命令：`scripts/accept.mjs`（`npm run accept`，在文件进仓库前拦住不合格的稿子）
 * - 文档：`docs/submission-pipeline.md` 第 4 节；`SKILL.md` 第一节只描述、不定义规则
 *
 * 约束：这个模块必须是纯函数、零依赖、不使用任何 Node API，
 * 因为构建期（Node）和收稿脚本（Node）都要能加载它。
 */

/** 元数据块的 id，写在 HTML 的 `<head>` 里，站点按它解析。 */
export const POST_META_ID = 'aiexpclub-post';

/** 投稿类型。成员只能投 project；monthly 只给管理员。 */
export const POST_KINDS = ['monthly', 'project'] as const;

export type PostKind = (typeof POST_KINDS)[number];

/** 中文标签：RSS、列表页共用 */
export const KIND_LABEL: Record<PostKind, string> = {
  monthly: '月报',
  project: '成员项目',
};

/** slug 允许的字符：小写字母、数字、连字符；用于目录名与 URL */
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** 字段长度与体积约束：收稿时严格校验，构建期只做宽松校验。 */
export const META_LIMITS = {
  /** 标题最短字数（中文按字计） */
  titleMin: 4,
  /** 标题最长字数 */
  titleMax: 60,
  /** 摘要最短字数 */
  summaryMin: 10,
  /** 摘要最长字数 */
  summaryMax: 200,
  /** 单份 HTML 体积上限，单位字节 */
  maxHtmlBytes: 5 * 1024 * 1024,
  /** 一个项目文件夹（HTML + 素材）的体积上限，单位字节 */
  maxPackageBytes: 20 * 1024 * 1024,
  /** 一个项目文件夹里的文件数上限（含 HTML） */
  maxPackageFiles: 200,
  /** 本期看点最多条数 */
  maxHighlights: 5,
  /** 主题标签最多条数 */
  maxTags: 8,
} as const;

/**
 * 一份合规的投稿元数据。
 * 两种类型共用同一组字段，按 kind 取用：
 * - monthly：issue / date 必填，period / highlights 可选
 * - project：slug 可选（没填就由标题生成），tags 可选
 */
export interface PostMeta {
  /** 投稿类型 */
  kind: PostKind;
  /** 标题，要求与正文唯一的 <h1> 完全一致 */
  title: string;
  /** 摘要，10–200 字 */
  summary: string;
  /** 作者（项目发起人）或执笔人（月报，多人用「、」连接） */
  author?: string;
  /** 目录名，也是发布路径的一部分：/projects/<slug>/ */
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
   * 三种写法都行：base64 data URL、随包提交的相对路径（`avatar.png`，按投稿目录解析）、
   * 站内绝对路径（`/projects/<slug>/avatar.png`）。外部域名会被拒——外链头像以后没了就是死图。
   */
  avatar?: string;
  /**
   * 作者自己网站的主页，可选。给了就让贡献者页上的昵称变成链接（新开标签页）。
   * 只收 http(s) 绝对地址：写 `example.com` 这种半截的会被拒。
   */
  homepage?: string;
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
    issues.push({ field: 'author', message: '缺少 author（作者/项目发起人）' });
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

  // 头像：base64、随包相对路径、站内绝对路径都行，唯独不收外部域名
  // （外链头像哪天对方删了就变死图，贡献者页会破一个洞）
  const avatar = text(record.avatar);
  const avatarKind = avatar ? classifyRef(avatar) : 'inline';
  const avatarLooksLikeImage =
    avatarKind === 'local' || avatarKind === 'site' || /^data:image\//i.test(avatar ?? '');
  if (avatar && (avatarKind === 'external' || !avatarLooksLikeImage)) {
    issues.push({
      field: 'avatar',
      message: `avatar "${avatar}" 只能是 base64 data URL、随包提交的相对路径或站内绝对路径，不要外部域名`,
    });
  }

  // 主页：只收 http(s) 绝对地址，写半截的会被拼到本站路径下面，点了 404
  const homepage = text(record.homepage);
  if (homepage && !/^https?:\/\/[^\s]+$/i.test(homepage)) {
    issues.push({
      field: 'homepage',
      message: `homepage "${homepage}" 要写成完整地址，以 http:// 或 https:// 开头`,
    });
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
      homepage,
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
 * 资源引用的形态。投稿是「一个文件夹」（`index.html` + 素材）还是一个文件，决定了哪些形态能用：
 * - `inline`：`data:`、页内锚点、`mailto:`、`tel:`，不产生任何请求，哪儿都能用
 * - `local`：同目录相对路径（`./a.png`、`assets/b.webp`），素材跟着文件夹一起进仓库
 * - `site`：站内绝对路径（`/projects/<slug>/a.png`），指向仓库里的固定位置
 * - `external`：外部域名、协议相对地址（`//cdn…`）、`../` 越级、`file:` 之类，一律拒
 */
export type RefKind = 'inline' | 'local' | 'site' | 'external';

/** 判断一处 `src` / `href` / `url(...)` 属于哪一类。 */
export function classifyRef(value: string): RefKind {
  const ref = value.trim();
  if (!ref) return 'external';
  if (/^(?:data:|#|mailto:|tel:)/i.test(ref)) return 'inline';
  if (ref.startsWith('//')) return 'external'; // 协议相对地址：跟着页面协议走，等于外链
  if (ref.startsWith('/')) return 'site';
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) return 'external'; // http: https: javascript: file: …
  if (ref.includes('\\') || ref.includes('\0')) return 'external'; // 反斜杠路径在浏览器里会被当分隔符，别赌
  if (ref.split('/').some((segment) => segment === '..')) return 'external'; // 越级到文件夹外面
  return 'local';
}

/** 页面里的一处资源引用。 */
export interface Ref {
  value: string;
  kind: RefKind;
}

/**
 * 收集页面里所有资源引用：`<script src>`、`<link href>`、媒体 `src`、`@import`、`url(...)`。
 * 指向项目本体的 `<a href>` 不在扫描范围内（那是这一页的主要作用）。
 */
export function collectRefs(html: string): Ref[] {
  const patterns: RegExp[] = [
    /<script[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
    /<link[^>]*\bhref\s*=\s*["']([^"']+)["']/gi,
    /<(?:img|source|iframe|video|audio)[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi,
    /@import\s+(?:url\()?["']([^"']+)["']/gi,
    /url\(\s*["']?([^"')]+?)["']?\s*\)/gi,
  ];

  const seen = new Set<string>();
  const refs: Ref[] = [];
  for (const pattern of patterns) {
    for (const matched of html.matchAll(pattern)) {
      const value = matched[1]?.trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      refs.push({ value, kind: classifyRef(value) });
    }
  }
  return refs;
}

/** 只取随包提交的素材（同目录相对路径），交给调用方去检查文件是否存在。 */
export function collectAssetRefs(html: string): string[] {
  return collectRefs(html)
    .filter((ref) => ref.kind === 'local')
    .map((ref) => ref.value.split(/[?#]/)[0]) // 去掉 query / hash，只留文件路径
    .filter((value): value is string => Boolean(value));
}

/**
 * 扫描不允许的资源引用。
 *
 * - 单文件投稿（月报）：任何指向外部或同目录的 CSS / JS / 图片 / 字体都算违规；
 * - 文件夹投稿（成员项目）：同目录与子目录的相对路径是正常写法，只拦外部域名与越级路径。
 */
export function findDisallowedRefs(html: string, options: { allowLocal?: boolean } = {}): string[] {
  const { allowLocal = false } = options;
  return collectRefs(html)
    .filter((ref) => ref.kind === 'external' || (ref.kind === 'local' && !allowLocal))
    .map((ref) => ref.value);
}

export interface DocumentCheckOptions {
  /**
   * 严格模式：额外校验文件体积、外链、`<h1>` 与 title 一致性。
   * 构建期用宽松模式（只认元数据，避免旧文件让构建失败），
   * 收稿命令用严格模式（不合格即拒绝，并说清是哪一条）。
   */
  strict?: boolean;
  /** 已知的文件字节数，仅严格模式使用 */
  bytes?: number;
  /**
   * 是否允许同目录相对素材（`./a.png`、`assets/b.webp`）。
   * 默认按 kind 判断：成员项目是一个文件夹，素材跟着进来，允许；月报是单个 HTML，不允许。
   */
  allowLocalAssets?: boolean;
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

  // 项目是「一个文件夹」，素材跟着 index.html 一起进仓库，相对路径合法；
  // 月报是单个 HTML，引用同目录文件会变死图，所以默认不允许，调用方也可以显式指定。
  const allowLocalAssets = options.allowLocalAssets ?? result.value.kind === 'project';

  // 正文 <h1> 与 title 必须逐字一致：列表里显示 title，点进去看到的却是另一个标题，
  // 读者会以为走错了页面。月报在构建期就拦；项目在收稿（严格模式）拦，老文件不让构建失败。
  if (result.value.kind === 'monthly' || strict) {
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

  const externalRefs = strict ? findDisallowedRefs(html, { allowLocal: allowLocalAssets }) : [];
  if (externalRefs.length > 0) {
    issues.push({
      field: 'externalRefs',
      message: allowLocalAssets
        ? `有 ${externalRefs.length} 处资源不能用（外部域名或 ../ 越级）：${externalRefs.slice(0, 5).join('、')}。素材请放进投稿文件夹，用相对路径引用`
        : `引用了 ${externalRefs.length} 处不允许的资源（外部域名或同目录文件），请改为内联或 base64：${externalRefs.slice(0, 5).join('、')}`,
    });
  }

  // 严格模式额外要求声明 UTF-8：缺了它，静态托管上中文会按系统编码猜，容易整页乱码
  if (strict && !/<meta[^>]+charset\s*=\s*["']?utf-8/i.test(html)) {
    issues.push({
      field: 'charset',
      message: '缺少 <meta charset="utf-8">，中文在浏览器里可能显示成乱码',
    });
  }

  // 头像：validatePostMeta 已经拦掉外部域名；这里只补一条「素材得真的跟着来」——
  // 收稿脚本会按投稿目录核对文件，构建期不做（老项目可能引用了又删过）。
  if (strict && result.value.avatar) {
    const avatarKind = classifyRef(result.value.avatar);
    if (avatarKind === 'local' && !allowLocalAssets) {
      issues.push({
        field: 'avatar',
        message: '单文件投稿的头像只能用 base64 data URL 或站内绝对路径，相对路径的文件不会跟着来',
      });
    }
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
 * - project → public/projects/slug/index.html
 * 收稿命令按它写入仓库；列表页按同一规则生成 href。
 */
export function publishPathOf(meta: PostMeta): { repoPath: string; publicPath: string } {
  const slug = meta.slug || slugify(meta.title);
  if (meta.kind === 'monthly') {
    const file = monthlyFileName(meta.issue ?? '000');
    return { repoPath: `public/monthly/${file}`, publicPath: `/monthly/${file}` };
  }
  return {
    repoPath: `public/projects/${slug}/index.html`,
    publicPath: `/projects/${slug}/`,
  };
}
