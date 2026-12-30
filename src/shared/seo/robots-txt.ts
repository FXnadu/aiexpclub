import { seoConfig } from '@/shared/config/seo';
import { siteConfig } from '@/shared/config/site';

export interface RobotsTxtOptions {
  siteUrl?: string;
  allowAiCrawlers?: boolean;
  aiUserAgents?: readonly string[];
  sitemapPath?: string;
}

/** 生成 robots.txt：公开内容允许抓取，显式声明 AI 爬虫策略并指向 sitemap。 */
export function buildRobotsTxt(options: RobotsTxtOptions = {}): string {
  const site = new URL(options.siteUrl ?? siteConfig.url);
  const allowAi = options.allowAiCrawlers ?? seoConfig.robots.allowAiCrawlers;
  const agents = options.aiUserAgents ?? seoConfig.robots.aiUserAgents;
  const sitemap = new URL(options.sitemapPath ?? '/sitemap-index.xml', site).toString();

  const lines: string[] = [
    `# ${siteConfig.name} (${site.origin})`,
    '# 公开内容对所有搜索引擎开放；下方显式声明对 AI 爬虫的策略。',
    '',
    'User-agent: *',
    'Allow: /',
    '',
  ];

  if (agents.length > 0) {
    lines.push(
      allowAi
        ? '# AI 搜索、问答与训练爬虫：允许抓取公开内容。'
        : '# AI 搜索、问答与训练爬虫：禁止抓取公开内容。',
    );
    for (const agent of agents) {
      lines.push(`User-agent: ${agent}`, allowAi ? 'Allow: /' : 'Disallow: /', '');
    }
  }

  lines.push(`Sitemap: ${sitemap}`, '');
  return lines.join('\n');
}
