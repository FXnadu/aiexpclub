import { seoConfig } from '@/shared/config/seo';
import { siteConfig } from '@/shared/config/site';
import type { BreadcrumbItem, JsonLdNode } from './json-ld';

export type SeoOgType = 'website' | 'article' | 'profile';

export interface SeoArticleMeta {
  publishedTime?: string;
  modifiedTime?: string;
  section?: string;
  tags?: readonly string[];
}

export interface SeoImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface SeoImageInput {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
}

export interface SeoInput {
  /** 页面标题（不含站点名后缀）；不传则使用站点的 defaultTitle */
  title?: string;
  /** 页面描述；不传则使用站点默认描述 */
  description?: string;
  /** 覆盖默认分享图：站内路径（如 /og/events.png）或绝对 URL */
  image?: string | SeoImageInput;
  /** 分享图替代文本；对象形式时也可写在对象内 */
  imageAlt?: string;
  /** Open Graph 类型，默认 website；文章/活动详情页用 article */
  type?: SeoOgType;
  /** 不希望被搜索引擎收录的页面设为 true（如草稿、后台、404） */
  noindex?: boolean;
  /** 显式覆盖 canonical URL；仅特殊页面需要 */
  canonical?: string;
  /** 文章类页面的时间与分类信息 */
  article?: SeoArticleMeta;
  /** 面包屑（首页起；最后一项可省略 path）；会输出 BreadcrumbList JSON-LD */
  breadcrumbs?: readonly BreadcrumbItem[];
  /** 页面自定义 JSON-LD 节点，会并入全站 @graph */
  jsonLd?: JsonLdNode | readonly JsonLdNode[];
}

export interface SeoMetadata {
  /** 最终写入 <title> 的完整标题 */
  title: string;
  description: string;
  canonical: string;
  robots: string;
  type: SeoOgType;
  image: SeoImage;
  siteName: string;
  /** og:locale，如 zh_CN */
  locale: string;
  /** 页面语言，如 zh-CN */
  lang: string;
  article?: SeoArticleMeta;
}

export interface BuildSeoInput extends SeoInput {
  /** 站点地址；默认取 siteConfig.url */
  site?: URL | string;
  /** 当前页面 URL；默认用站点根路径（方便测试） */
  url?: URL | string;
  /** 站点名，默认取 siteConfig.name */
  siteName?: string;
}

const INDEXABLE_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex, follow';

/** 把站内路径或绝对 URL 解析为绝对 URL。 */
export function absoluteUrl(pathOrUrl: string, site: URL | string = siteConfig.url): string {
  const base = site instanceof URL ? site : new URL(site);
  return new URL(pathOrUrl, base).toString();
}

/**
 * 统一生成目录式 URL：非文件路径一律补结尾斜杠。
 * 例如 /events → /events/，/og/a.png 保持原样。
 */
export function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const lastSegment = pathname.split('/').pop() ?? '';
  if (lastSegment.includes('.')) return pathname;
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

/** 页面标题策略：不传用站点默认标题；已包含品牌名时不再重复拼接。 */
export function formatPageTitle(title?: string): string {
  if (!title) return siteConfig.defaultTitle;
  if (title.includes(siteConfig.name)) return title;
  return `${title} · ${siteConfig.name}`;
}

/** zh-CN → zh_CN（Open Graph 约定） */
export function toOgLocale(locale: string): string {
  return locale.replace('-', '_');
}

function resolveImage(
  image: string | SeoImageInput | undefined,
  imageAlt: string | undefined,
  site: URL,
): SeoImage {
  const fallback = seoConfig.defaultImage;
  if (!image) {
    return {
      src: absoluteUrl(fallback.path, site),
      alt: fallback.alt,
      width: fallback.width,
      height: fallback.height,
    };
  }
  const override = typeof image === 'string' ? { src: image } : image;
  const isDefault = override.src === fallback.path;
  return {
    src: absoluteUrl(override.src, site),
    alt: override.alt ?? imageAlt ?? fallback.alt,
    width: override.width ?? (isDefault ? fallback.width : undefined),
    height: override.height ?? (isDefault ? fallback.height : undefined),
  };
}

export function buildSeoMetadata(input: BuildSeoInput): SeoMetadata {
  const site = input.site
    ? input.site instanceof URL
      ? input.site
      : new URL(input.site)
    : new URL(siteConfig.url);
  const currentUrl = input.url ? (input.url instanceof URL ? input.url : new URL(input.url)) : site;
  const canonical = input.canonical
    ? absoluteUrl(input.canonical, site)
    : new URL(normalizePathname(currentUrl.pathname), site.origin).toString();

  return {
    title: formatPageTitle(input.title?.trim()),
    description: input.description?.trim() || siteConfig.description,
    canonical,
    robots: input.noindex ? NOINDEX_ROBOTS : INDEXABLE_ROBOTS,
    type: input.type ?? 'website',
    image: resolveImage(input.image, input.imageAlt, site),
    siteName: input.siteName ?? siteConfig.name,
    locale: toOgLocale(siteConfig.locale),
    lang: siteConfig.locale,
    article: input.article,
  };
}
