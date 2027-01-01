/**
 * 社群月报的 RSS 2.0 feed。
 *
 * 目的：让 `/monthly/` 的期目能被动订阅（Feedly、Inoreader 等），也让 AI 抓取有个稳定入口。
 * 每条只输出标题、摘要、期号分类与原文链接，不输出全文——正文仍是 `public/monthly/` 下那份独立 HTML。
 * 数据来源与列表完全一致：`getMonthlyIssues()` 扫 `public/monthly/*.html` 的元数据块。
 */
import { KIND_LABEL } from '@/shared/content/meta';
import { siteConfig } from '@/shared/config/site';
import { getMonthlyIssues, type MonthlyIssue } from './monthly';

/** 频道标题与描述 */
const CHANNEL_TITLE = `${siteConfig.name} 社群月报`;
const CHANNEL_DESCRIPTION = '每月把群里的讨论、经验与踩坑合订成一篇；没进群的人也能一次读完。';

/** feed 里最多保留多少期，避免文件无限增长 */
const MAX_ITEMS = 20;

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const pad = (value: number): string => String(value).padStart(2, '0');

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 把 YYYY-MM-DD 转成 RSS 要求的 RFC 822 时间（按北京时间当天 0 点） */
function toRfc822(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return `${WEEKDAYS[utc.getUTCDay()]}, ${pad(day)} ${MONTHS[month - 1]} ${year} 00:00:00 +0800`;
}

function renderItem(issue: MonthlyIssue, base: string): string {
  const link = `${base}${issue.href}`;
  const label = `${KIND_LABEL[issue.kind]} ${issue.id}`;
  const description = [issue.summary, issue.author ? `执笔：${issue.author}` : null]
    .filter(Boolean)
    .join(' / ');

  const lines = [
    '    <item>',
    `      <title>${escapeXml(`${label} · ${issue.title}`)}</title>`,
    `      <link>${escapeXml(link)}</link>`,
    `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
    // 月报的 date 是必填字段，这里只是类型上的兜底：没有日期就不输出 pubDate，而不是拼一个坏日期
    issue.date ? `      <pubDate>${toRfc822(issue.date)}</pubDate>` : null,
    `      <category>${escapeXml(KIND_LABEL[issue.kind])}</category>`,
    issue.author ? `      <dc:creator>${escapeXml(issue.author)}</dc:creator>` : null,
    issue.tags?.length
      ? `      <dc:subject>${escapeXml(issue.tags.join(', '))}</dc:subject>`
      : null,
    `      <description>${escapeXml(description)}</description>`,
    '    </item>',
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
}

/** 生成完整 feed；`issues` 默认取构建期扫描结果，测试时可以显式传入 */
export function buildMonthlyFeed(issues: MonthlyIssue[] = getMonthlyIssues()): string {
  const base = siteConfig.url.replace(/\/$/, '');
  const items = issues.slice(0, MAX_ITEMS);
  const lastBuildDate = items[0]?.date ? toRfc822(items[0].date) : new Date().toUTCString();

  const channel = [
    '  <channel>',
    `    <title>${escapeXml(CHANNEL_TITLE)}</title>`,
    `    <link>${escapeXml(`${base}/monthly/`)}</link>`,
    `    <description>${escapeXml(CHANNEL_DESCRIPTION)}</description>`,
    `    <language>${siteConfig.locale}</language>`,
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <generator>Astro</generator>`,
    `    <atom:link href="${escapeXml(`${base}/monthly/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    ...items.map((issue) => renderItem(issue, base)),
    '  </channel>',
  ].join('\n');

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    channel,
    '</rss>',
    '',
  ].join('\n');
}
