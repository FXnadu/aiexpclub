import { seoConfig } from '@/shared/config/seo';
import { siteConfig } from '@/shared/config/site';

/**
 * 生成 /llms.txt（https://llmstxt.org 约定）：
 * 用 Markdown 给 AI 搜索与问答引擎提供站点摘要和关键页面入口。
 */
export function buildLlmsTxt(siteUrl: string = siteConfig.url): string {
  const site = new URL(siteUrl);
  const config = seoConfig.llmsTxt;
  const lines: string[] = [`# ${config.title}`, '', `> ${config.summary}`, ''];

  for (const detail of config.details) {
    lines.push(detail, '');
  }

  for (const section of config.sections) {
    lines.push(`## ${section.title}`, '');
    for (const link of section.links) {
      lines.push(`- [${link.title}](${new URL(link.path, site).toString()}): ${link.description}`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}
