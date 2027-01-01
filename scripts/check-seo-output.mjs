#!/usr/bin/env node
/**
 * 构建后 SEO / GEO 输出校验（npm run build 的 postbuild 自动执行）。
 *
 * 它检查 dist/ 中真实生成的产物，而不是源码：
 *  - 每个 HTML 页面都有唯一 title、description、canonical、robots、OG / Twitter 标签
 *    （成员投稿的 projects/、monthly/ 独立页面除外，它们不套站点模板）
 *  - canonical 与 og:url 一致，og:image 指向真实存在的文件
 *  - 旧地址重定向页带 noindex，canonical 与跳转目标一致且目标页面真实存在
 *  - JSON-LD 可解析，并包含 Organization / WebSite / WebPage 基础图谱与正确的 @id 关联
 *  - 404 页面带 noindex，且不进入 sitemap
 *  - robots.txt、llms.txt、site.webmanifest、sitemap 与 canonical 使用同一站点源
 *  - manifest 图标与默认分享图存在，默认分享图为 1200×630
 *
 * 运行：npm run check:seo（或 npm run build 自动运行）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const errors = [];
const checks = [];

function fail(file, message) {
  errors.push(`${file}: ${message}`);
}

function check(condition, file, message) {
  checks.push(1);
  if (!condition) fail(file, message);
  return Boolean(condition);
}

/**
 * 收集需要做 SEO 检查的页面：只看站点自己生成的 HTML。
 * `projects/`、`monthly/` 下是成员投来的独立页面（见 public/ 对应目录），
 * 它们不套站点模板、没有 canonical / OG / JSON-LD，不在这里检查。
 */
const SUBMITTED_PAGE_DIRS = new Set(['projects', 'monthly']);

function walkHtml(dir, files = [], top = true) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '_astro') continue;
      if (top && SUBMITTED_PAGE_DIRS.has(entry.name)) continue;
      walkHtml(abs, files, false);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(abs);
    }
  }
  return files;
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
}

function attr(tag, name) {
  const match = new RegExp(`\\b${name}="([^"]*)"`, 'i').exec(tag);
  return match?.[1];
}

function metaContent(html, key, value) {
  const tag = tags(html, 'meta').find((candidate) => attr(candidate, key) === value);
  return tag ? attr(tag, 'content') : undefined;
}

function linkHref(html, rel) {
  const tag = tags(html, 'link').find((candidate) => attr(candidate, 'rel') === rel);
  return tag ? attr(tag, 'href') : undefined;
}

function fileForUrlPath(pathname) {
  const clean = decodeURIComponent(pathname);
  const relative = clean.endsWith('/') ? `${clean}index.html` : clean;
  return path.join(DIST, relative.replace(/^\/+/, ''));
}

function rel(abs) {
  return path.relative(ROOT, abs).split(path.sep).join('/');
}

if (!fs.existsSync(DIST)) {
  console.error('SEO output check FAILED: dist/ does not exist. Run npm run build first.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// 1. 每个 HTML 页面
// ---------------------------------------------------------------------------
const htmlFiles = walkHtml(DIST).sort();
let primaryOrigin = '';

for (const file of htmlFiles) {
  const id = rel(file);
  const html = fs.readFileSync(file, 'utf8');
  const isNotFound = path.basename(file) === '404.html';

  // 只统计 <head> 里的文档标题：正文里内联 SVG 的 <title> 是可访问性标注，不是页面标题
  const head = /<head[\s\S]*?<\/head>/i.exec(html)?.[0] ?? html;
  const titleMatches = [...head.matchAll(/<title>([\s\S]*?)<\/title>/gi)];
  check(
    titleMatches.length === 1,
    id,
    `expected exactly one <title>, found ${titleMatches.length}`,
  );
  const title = titleMatches[0]?.[1].trim() ?? '';
  check(title.length > 0, id, '<title> is empty');

  const robots = metaContent(html, 'name', 'robots') ?? '';
  check(robots.length > 0, id, 'meta robots is missing');

  const canonical = linkHref(html, 'canonical') ?? '';
  let canonicalUrl;
  try {
    canonicalUrl = new URL(canonical);
  } catch {
    fail(id, `canonical is not an absolute URL: "${canonical}"`);
  }
  check(canonicalUrl?.protocol === 'https:', id, 'canonical must use https');

  // Astro 静态重定向页只包含 title / refresh / noindex / canonical，不套用完整页面 SEO 检查
  const refresh = metaContent(html, 'http-equiv', 'refresh');
  if (refresh) {
    check(robots.startsWith('noindex'), id, 'redirect page must be noindex');
    const match = /(?:^|;)\s*url=(.+)$/i.exec(refresh);
    const target = match?.[1]?.trim() ?? '';
    let targetUrl;
    try {
      targetUrl = new URL(target, canonicalUrl);
    } catch {
      fail(id, `redirect target is not a valid URL: "${target}"`);
    }
    check(Boolean(target), id, 'redirect page has no refresh target');
    if (targetUrl && canonicalUrl) {
      check(
        canonicalUrl.toString() === targetUrl.toString(),
        id,
        'redirect canonical does not match the refresh target',
      );
      check(
        fs.existsSync(fileForUrlPath(targetUrl.pathname)),
        id,
        `redirect target has no built HTML page: ${targetUrl.pathname}`,
      );
    }
    continue;
  }

  const description = metaContent(html, 'name', 'description')?.trim() ?? '';
  check(description.length >= 20, id, 'meta description is missing or too short');

  if (isNotFound) {
    check(robots.startsWith('noindex'), id, '404 page must be noindex');
  }

  check(canonical === metaContent(html, 'property', 'og:url'), id, 'canonical and og:url differ');

  for (const [property, label] of [
    ['og:title', 'og:title'],
    ['og:description', 'og:description'],
    ['og:image', 'og:image'],
    ['og:type', 'og:type'],
    ['og:site_name', 'og:site_name'],
  ]) {
    check(Boolean(metaContent(html, 'property', property)), id, `missing ${label}`);
  }
  check(
    metaContent(html, 'name', 'twitter:card') === 'summary_large_image',
    id,
    'missing twitter:card',
  );
  check(Boolean(metaContent(html, 'name', 'twitter:title')), id, 'missing twitter:title');
  check(Boolean(metaContent(html, 'name', 'twitter:image')), id, 'missing twitter:image');

  const ogImage = metaContent(html, 'property', 'og:image') ?? '';
  try {
    const imageUrl = new URL(ogImage);
    check(
      fs.existsSync(fileForUrlPath(imageUrl.pathname)),
      id,
      `og:image file does not exist in dist: ${imageUrl.pathname}`,
    );
  } catch {
    fail(id, `og:image is not an absolute URL: "${ogImage}"`);
  }

  check(Boolean(linkHref(html, 'icon')), id, 'missing favicon link');
  check(linkHref(html, 'manifest') === '/site.webmanifest', id, 'missing manifest link');

  const jsonLd = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ];
  check(jsonLd.length >= 1, id, 'missing JSON-LD script');
  if (jsonLd.length > 0) {
    let graph;
    try {
      graph = JSON.parse(jsonLd[0][1]);
    } catch (error) {
      fail(id, `JSON-LD is not valid JSON: ${error.message}`);
    }
    if (graph) {
      check(graph['@context'] === 'https://schema.org', id, 'JSON-LD @context is not schema.org');
      const nodes = Array.isArray(graph['@graph']) ? graph['@graph'] : [];
      const byType = (type) => nodes.find((node) => node['@type'] === type);
      const organization = byType('Organization');
      const website = byType('WebSite');
      const webPage = byType('WebPage');
      check(Boolean(organization), id, 'JSON-LD missing Organization');
      check(Boolean(website), id, 'JSON-LD missing WebSite');
      check(Boolean(webPage), id, 'JSON-LD missing WebPage');
      if (canonicalUrl && organization && website && webPage) {
        const origin = canonicalUrl.origin;
        if (!primaryOrigin) primaryOrigin = origin;
        check(
          organization['@id'] === `${origin}/#organization`,
          id,
          'Organization @id is not stable',
        );
        check(website['@id'] === `${origin}/#website`, id, 'WebSite @id is not stable');
        check(
          webPage['@id'] === `${canonical}#webpage`,
          id,
          'WebPage @id is not canonical#webpage',
        );
        check(webPage.url === canonical, id, 'WebPage.url does not match canonical');
        check(
          webPage.isPartOf?.['@id'] === `${origin}/#website`,
          id,
          'WebPage is not linked to the WebSite node',
        );
        check(
          webPage.publisher?.['@id'] === `${origin}/#organization`,
          id,
          'WebPage is not linked to the Organization node',
        );
        check(
          Array.isArray(organization.alternateName) && organization.alternateName.length > 0,
          id,
          'Organization.alternateName is missing',
        );
        check(
          organization.logo?.url?.startsWith(`${origin}/`),
          id,
          'Organization logo URL is not absolute',
        );
        check(website.inLanguage, id, 'WebSite.inLanguage is missing');
      }
    }
  }
}

check(htmlFiles.length >= 1, 'dist', 'no HTML pages were generated');

// ---------------------------------------------------------------------------
// 2. robots.txt / llms.txt / manifest / sitemap
// ---------------------------------------------------------------------------
const robotsPath = path.join(DIST, 'robots.txt');
check(fs.existsSync(robotsPath), 'dist/robots.txt', 'missing robots.txt');
if (fs.existsSync(robotsPath)) {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  check(/User-agent:\s*\*/i.test(robots), 'dist/robots.txt', 'missing User-agent: * group');
  check(Boolean(primaryOrigin), 'dist/robots.txt', 'cannot determine site origin from canonical');
  if (primaryOrigin) {
    check(
      robots.includes(`Sitemap: ${primaryOrigin}/sitemap-index.xml`),
      'dist/robots.txt',
      'Sitemap URL does not match the canonical origin',
    );
  }
}

const llmsPath = path.join(DIST, 'llms.txt');
check(fs.existsSync(llmsPath), 'dist/llms.txt', 'missing llms.txt');
if (fs.existsSync(llmsPath)) {
  const llms = fs.readFileSync(llmsPath, 'utf8');
  check(/^# \S/m.test(llms), 'dist/llms.txt', 'missing H1 title');
  check(/^> \S/m.test(llms), 'dist/llms.txt', 'missing blockquote summary');
  if (primaryOrigin) {
    check(llms.includes(`${primaryOrigin}/`), 'dist/llms.txt', 'does not link to the site origin');
  }
}

const manifestPath = path.join(DIST, 'site.webmanifest');
check(fs.existsSync(manifestPath), 'dist/site.webmanifest', 'missing site.webmanifest');
if (fs.existsSync(manifestPath)) {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    check(
      Array.isArray(manifest.icons) && manifest.icons.length > 0,
      'dist/site.webmanifest',
      'icons is empty',
    );
    for (const icon of manifest.icons ?? []) {
      const iconFile = path.join(DIST, String(icon.src).replace(/^\/+/, ''));
      check(fs.existsSync(iconFile), 'dist/site.webmanifest', `icon file missing: ${icon.src}`);
    }
  } catch (error) {
    fail('dist/site.webmanifest', `invalid JSON: ${error.message}`);
  }
}

const sitemapIndexPath = path.join(DIST, 'sitemap-index.xml');
const sitemapPath = path.join(DIST, 'sitemap-0.xml');
check(fs.existsSync(sitemapIndexPath), 'dist/sitemap-index.xml', 'missing sitemap index');
check(fs.existsSync(sitemapPath), 'dist/sitemap-0.xml', 'missing sitemap-0.xml');
let sitemapCount = 0;
if (fs.existsSync(sitemapPath) && primaryOrigin) {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
  sitemapCount = locs.length;
  check(locs.length > 0, 'dist/sitemap-0.xml', 'sitemap has no URLs');
  check(locs.includes(`${primaryOrigin}/`), 'dist/sitemap-0.xml', 'home page is missing');
  for (const loc of locs) {
    let locUrl;
    try {
      locUrl = new URL(loc);
    } catch {
      fail('dist/sitemap-0.xml', `invalid URL: ${loc}`);
      continue;
    }
    check(
      locUrl.origin === primaryOrigin,
      'dist/sitemap-0.xml',
      `origin differs from canonical: ${loc}`,
    );
    check(
      !/^\/(404|500)(\/|$)/.test(locUrl.pathname),
      'dist/sitemap-0.xml',
      `error page is listed: ${loc}`,
    );
    check(
      fs.existsSync(fileForUrlPath(locUrl.pathname)),
      'dist/sitemap-0.xml',
      `URL has no built HTML file: ${loc}`,
    );
  }
}

// ---------------------------------------------------------------------------
// 3. 默认分享图与图标尺寸
// ---------------------------------------------------------------------------
const imageExpectations = [
  ['dist/og/og-default.png', 1200, 630],
  ['dist/icons/icon-192.png', 192, 192],
  ['dist/icons/icon-512.png', 512, 512],
  ['dist/icons/icon-maskable-512.png', 512, 512],
  ['dist/icons/apple-touch-icon.png', 180, 180],
  ['dist/brand/logo.png', 1225, 541],
];
for (const [file, width, height] of imageExpectations) {
  const abs = path.join(ROOT, file);
  if (!check(fs.existsSync(abs), file, 'image file is missing')) continue;
  try {
    const metadata = await sharp(abs).metadata();
    check(
      metadata.width === width && metadata.height === height,
      file,
      `expected ${width}×${height}, got ${metadata.width}×${metadata.height}`,
    );
  } catch (error) {
    fail(file, `cannot read image: ${error.message}`);
  }
}

// ---------------------------------------------------------------------------
// 结果
// ---------------------------------------------------------------------------
if (errors.length > 0) {
  console.error(`SEO output check FAILED: ${errors.length} problem(s).`);
  for (const error of errors) console.error(`  - ${error}`);
  console.error('');
  console.error(
    'Fix the generator/config, rebuild, and see docs/seo-geo.md for the expected output.',
  );
  process.exit(1);
}

console.log(
  `SEO output check PASSED: ${htmlFiles.length} HTML page(s), ${sitemapCount} sitemap URL(s), ${checks.length} assertions, origin ${primaryOrigin}.`,
);
