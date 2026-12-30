#!/usr/bin/env node
/**
 * 生成品牌与 SEO 用的静态图片资源：
 *  - public/favicon.svg（罗盘图标）
 *  - public/icons/icon-32.png、icon-192.png、icon-512.png、icon-maskable-512.png、apple-touch-icon.png
 *  - public/brand/logo.png（由 public/logo.svg 渲染，供 JSON-LD 使用）
 *  - public/og/og-default.png（1200×630 默认分享图）
 *
 * 依赖 public/logo.svg（官方 logo）与 sharp（devDependency）。
 * 运行：npm run assets:generate
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const LOGO_SOURCE = path.join(PUBLIC_DIR, 'logo.svg');

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const OG_BACKGROUND = '#ffffff';

if (!fs.existsSync(LOGO_SOURCE)) {
  throw new Error('Missing public/logo.svg — cannot generate brand assets.');
}

for (const dir of ['icons', 'brand', 'og']) {
  fs.mkdirSync(path.join(PUBLIC_DIR, dir), { recursive: true });
}

/**
 * 从官方 logo 的罗盘标记提炼出的方形图标。
 * 背景为深色圆角（或全出血）方块，罗盘线条加粗以保证小尺寸下依然清晰。
 */
function compassIconSvg({ rounded = true } = {}) {
  const scale = 0.142;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
    '  <defs>',
    '    <linearGradient id="icon-bg" x1="0" y1="0" x2="1" y2="1">',
    '      <stop offset="0" stop-color="#111827"/>',
    '      <stop offset="1" stop-color="#0b1220"/>',
    '    </linearGradient>',
    '  </defs>',
    `  <rect width="64" height="64"${rounded ? ' rx="14"' : ''} fill="url(#icon-bg)"/>`,
    `  <g transform="translate(32 32) scale(${scale}) translate(-247.5 -275)">`,
    '    <path d="M 334.3 132.6 A 168.5 168.5 0 1 0 397.6 200.5" fill="none" stroke="#ffffff" stroke-width="15" stroke-linecap="round"/>',
    '    <path fill="#ffffff" d="M 156 356 L 192 331 L 208 320 L 226 308 L 241 299 L 256 290 L 268 276 L 295 246 L 322 216 L 349 187 L 361 172 L 338 189 L 314 207 L 282 231 L 248 255 L 238 262 L 226 277 L 200 307 L 173 337 Z"/>',
    '    <circle cx="247.5" cy="275" r="7" fill="#0b1220"/>',
    '    <circle cx="367" cy="157" r="13" fill="#ffffff"/>',
    '  </g>',
    '</svg>',
  ].join('\n');
}

const roundedIcon = compassIconSvg();
const squareIcon = compassIconSvg({ rounded: false });

// 1. SVG favicon
fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.svg'), `${roundedIcon}\n`, 'utf8');

// 2. PNG 图标
const iconJobs = [
  { svg: roundedIcon, file: 'icons/icon-32.png', size: 32 },
  { svg: roundedIcon, file: 'icons/icon-192.png', size: 192 },
  { svg: roundedIcon, file: 'icons/icon-512.png', size: 512 },
  { svg: squareIcon, file: 'icons/icon-maskable-512.png', size: 512 },
  { svg: squareIcon, file: 'icons/apple-touch-icon.png', size: 180 },
];
for (const job of iconJobs) {
  await sharp(Buffer.from(job.svg))
    .resize(job.size, job.size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(PUBLIC_DIR, job.file));
}

// 3. Organization logo（PNG，JSON-LD 使用）
const logoWidth = 1225;
const logoHeight = 541;
await sharp(LOGO_SOURCE)
  .resize(logoWidth, logoHeight)
  .png({ compressionLevel: 9 })
  .toFile(path.join(PUBLIC_DIR, 'brand', 'logo.png'));

// 4. 默认 Open Graph / Twitter 分享图（1200×630）
function buildOgBackgroundSvg() {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}">`,
    '  <defs>',
    '    <linearGradient id="bar" x1="0" y1="0" x2="1" y2="0">',
    '      <stop offset="0" stop-color="#6366f1"/>',
    '      <stop offset="0.5" stop-color="#0ea5e9"/>',
    '      <stop offset="1" stop-color="#22d3ee"/>',
    '    </linearGradient>',
    '    <radialGradient id="glow-1" cx="0.5" cy="0.5" r="0.5">',
    '      <stop offset="0" stop-color="#6366f1" stop-opacity="0.18"/>',
    '      <stop offset="1" stop-color="#6366f1" stop-opacity="0"/>',
    '    </radialGradient>',
    '    <radialGradient id="glow-2" cx="0.5" cy="0.5" r="0.5">',
    '      <stop offset="0" stop-color="#22d3ee" stop-opacity="0.16"/>',
    '      <stop offset="1" stop-color="#22d3ee" stop-opacity="0"/>',
    '    </radialGradient>',
    '  </defs>',
    `  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="${OG_BACKGROUND}"/>`,
    `  <circle cx="1050" cy="90" r="360" fill="url(#glow-1)"/>`,
    `  <circle cx="110" cy="590" r="330" fill="url(#glow-2)"/>`,
    `  <rect width="${OG_WIDTH}" height="10" fill="url(#bar)"/>`,
    '  <text x="600" y="527" text-anchor="middle" font-family="Microsoft YaHei, Noto Sans CJK SC, Noto Sans SC, PingFang SC, sans-serif" font-size="38" font-weight="700" fill="#0f172a">一起探索 AI 的无限可能</text>',
    '  <text x="600" y="576" text-anchor="middle" font-family="Segoe UI, Helvetica Neue, Arial, sans-serif" font-size="24" font-weight="600" letter-spacing="3" fill="#4f46e5">aiexpclub.com</text>',
    '</svg>',
  ].join('\n');
}

const OG_LOGO_WIDTH = 800;
const logoBuffer = await sharp(LOGO_SOURCE)
  .resize({ width: OG_LOGO_WIDTH })
  // 把抗锯齿边缘的透明像素压到白底，避免 multiply 合成后出现细线。
  .flatten({ background: '#ffffff' })
  .png()
  .toBuffer();
const logoMeta = await sharp(logoBuffer).metadata();
const backgroundBuffer = await sharp(Buffer.from(buildOgBackgroundSvg())).png().toBuffer();

await sharp(backgroundBuffer)
  .composite([
    {
      input: logoBuffer,
      left: Math.round((OG_WIDTH - (logoMeta.width ?? OG_LOGO_WIDTH)) / 2),
      top: 70,
      // logo.svg 自带白色底，multiply 让白底融入浅色背景，只留下深色标记。
      blend: 'multiply',
    },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(PUBLIC_DIR, 'og', 'og-default.png'));

console.log('Brand assets generated:');
for (const file of [
  'favicon.svg',
  ...iconJobs.map((job) => job.file),
  'brand/logo.png',
  'og/og-default.png',
]) {
  const size = fs.statSync(path.join(PUBLIC_DIR, file)).size;
  console.log(`  public/${file} (${size} bytes)`);
}
