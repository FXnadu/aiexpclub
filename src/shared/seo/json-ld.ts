import { seoConfig } from '@/shared/config/seo';
import { siteConfig } from '@/shared/config/site';
import type { SeoMetadata } from './seo';

export type JsonLdNode = Record<string, unknown>;
export type JsonLdInput = JsonLdNode | readonly JsonLdNode[];

export interface BreadcrumbItem {
  name: string;
  /** 站内路径或绝对 URL；最后一项可省略，默认为当前页面 */
  path?: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

const SCHEMA_CONTEXT = 'https://schema.org';

function originOf(site: URL | string): string {
  return (site instanceof URL ? site : new URL(site)).origin;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 全站 Organization 节点：品牌实体、logo 与官方主页。 */
export function organizationNode(site: URL | string): JsonLdNode {
  const origin = originOf(site);
  const sameAs = [...seoConfig.organization.sameAs].filter(Boolean);
  return {
    '@type': 'Organization',
    '@id': `${origin}/#organization`,
    name: siteConfig.name,
    alternateName: [...siteConfig.alternateName],
    url: `${origin}/`,
    description: siteConfig.description,
    foundingDate: siteConfig.foundedOn,
    logo: {
      '@type': 'ImageObject',
      '@id': `${origin}/#logo`,
      url: new URL(seoConfig.organization.logoPath, origin).toString(),
      width: seoConfig.organization.logoWidth,
      height: seoConfig.organization.logoHeight,
      caption: siteConfig.name,
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/** 全站 WebSite 节点：站点名称、语言与发布者。 */
export function websiteNode(site: URL | string): JsonLdNode {
  const origin = originOf(site);
  return {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: `${origin}/`,
    name: siteConfig.name,
    alternateName: [...siteConfig.alternateName],
    description: siteConfig.description,
    inLanguage: siteConfig.locale,
    publisher: { '@id': `${origin}/#organization` },
  };
}

/** 当前页面的 WebPage 节点，与 Organization / WebSite 通过 @id 关联。 */
export function webPageNode(site: URL | string, canonical: string, meta: SeoMetadata): JsonLdNode {
  const origin = originOf(site);
  const node: JsonLdNode = {
    '@type': 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: meta.title,
    description: meta.description,
    inLanguage: meta.lang,
    isPartOf: { '@id': `${origin}/#website` },
    publisher: { '@id': `${origin}/#organization` },
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: meta.image.src,
      ...(meta.image.width ? { width: meta.image.width } : {}),
      ...(meta.image.height ? { height: meta.image.height } : {}),
      caption: meta.image.alt,
    },
  };
  if (meta.article?.publishedTime) node.datePublished = meta.article.publishedTime;
  if (meta.article?.modifiedTime) node.dateModified = meta.article.modifiedTime;
  return node;
}

/** BreadcrumbList 节点；没有面包屑时返回 undefined。 */
export function breadcrumbNode(
  items: readonly BreadcrumbItem[],
  site: URL | string,
  canonical: string,
): JsonLdNode | undefined {
  if (items.length === 0) return undefined;
  const origin = originOf(site);
  return {
    '@type': 'BreadcrumbList',
    '@id': `${canonical}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.path ? new URL(item.path, origin).toString() : canonical,
    })),
  };
}

/**
 * FAQPage 节点，对应页面上真实可见的问答内容。
 * 不要把不可见的 SEO 问答、或没有实际答案的问题放进来。
 */
export function faqNode(items: readonly FaqItem[], pageUrl?: string): JsonLdNode {
  return {
    '@type': 'FAQPage',
    ...(pageUrl ? { '@id': `${pageUrl}#faq`, url: pageUrl } : {}),
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

function normalizeNode(node: JsonLdNode): JsonLdNode[] {
  const copy = { ...node };
  delete copy['@context'];
  const nested = copy['@graph'];
  delete copy['@graph'];

  const result: JsonLdNode[] = [];
  if (Array.isArray(nested)) {
    for (const child of nested) {
      if (isRecord(child)) result.push(...normalizeNode(child));
    }
  }
  if (Object.keys(copy).length > 0) result.push(copy);
  return result;
}

/** 把多个节点（含带 @context / @graph 的完整文档）合并成单个 @graph 的节点数组。 */
export function mergeJsonLdGraph(
  baseNodes: readonly JsonLdNode[],
  extra?: JsonLdInput,
): JsonLdNode[] {
  const extraNodes: JsonLdNode[] = !extra
    ? []
    : Array.isArray(extra)
      ? [...(extra as readonly JsonLdNode[])]
      : [extra as JsonLdNode];
  const merged: JsonLdNode[] = [];
  for (const node of [...baseNodes, ...extraNodes]) {
    merged.push(...normalizeNode(node));
  }
  return merged;
}

/** 生成可安全内嵌到 <script type="application/ld+json"> 的 JSON 字符串。 */
export function serializeJsonLd(nodes: readonly JsonLdNode[]): string {
  return JSON.stringify({ '@context': SCHEMA_CONTEXT, '@graph': nodes }).replace(/</g, '\\u003c');
}

export interface PageGraphOptions {
  site: URL | string;
  canonical: string;
  meta: SeoMetadata;
  breadcrumbs?: readonly BreadcrumbItem[];
  extra?: JsonLdInput;
}

/** 组装整页 JSON-LD：Organization + WebSite + WebPage + 可选面包屑 + 页面自定义节点。 */
export function buildPageGraph({
  site,
  canonical,
  meta,
  breadcrumbs,
  extra,
}: PageGraphOptions): JsonLdNode[] {
  const baseNodes: JsonLdNode[] = [
    organizationNode(site),
    websiteNode(site),
    webPageNode(site, canonical, meta),
  ];
  const crumbs = breadcrumbs ? breadcrumbNode(breadcrumbs, site, canonical) : undefined;
  if (crumbs) baseNodes.push(crumbs);
  return mergeJsonLdGraph(baseNodes, extra);
}
