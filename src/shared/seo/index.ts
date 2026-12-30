/**
 * SEO / GEO 模块的公共出口。
 * 页面级元信息由 BaseLayout 统一接入 Seo.astro；
 * 功能模块需要自定义结构化数据时，从这里导入类型与节点构造器。
 */
export {
  absoluteUrl,
  buildSeoMetadata,
  formatPageTitle,
  normalizePathname,
  toOgLocale,
} from './seo';
export type {
  BuildSeoInput,
  SeoArticleMeta,
  SeoImage,
  SeoImageInput,
  SeoInput,
  SeoMetadata,
  SeoOgType,
} from './seo';

export {
  breadcrumbNode,
  buildPageGraph,
  faqNode,
  mergeJsonLdGraph,
  organizationNode,
  serializeJsonLd,
  webPageNode,
  websiteNode,
} from './json-ld';
export type { BreadcrumbItem, FaqItem, JsonLdInput, JsonLdNode, PageGraphOptions } from './json-ld';

export { buildLlmsTxt } from './llms-txt';
export { buildRobotsTxt } from './robots-txt';
export type { RobotsTxtOptions } from './robots-txt';
