#!/usr/bin/env node
/**
 * 生成品牌与 SEO 用的静态图片资源：
 *  - public/favicon.svg（AIEC 方块图标）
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
 * 图标位（favicon / PWA）用 AIEC 四字母方块：2×2 排列，圆角蓝板，无削角无折面。
 * 字腔直接取自 Inter Bold 的真实轮廓（cap height 归一化到 100，构建时不依赖字体文件），
 * 所以它和站内字标是同一套字形，不是手搓的方块。
 * 实测：64 / 32 认得出来，16 只剩蓝底白纹 —— 四个字母放 16px 的物理上限。
 */
const AIEC_GLYPHS = {
  A: {
    adv: 102.62,
    d: 'M3.29 0 37.45 -100H64.3L99.33 0H76.58L60.54 -48.26Q57.65 -57.58 54.66 -68.69Q51.68 -79.8 48.39 -92.95H52.89Q49.66 -79.73 46.88 -68.56Q44.09 -57.38 41.34 -48.26L25.91 0ZM24.63 -23.22V-39.26H77.99V-23.22Z',
  },
  I: { adv: 38.59, d: 'M29.53 -100V0H9.06V-100Z' },
  E: {
    adv: 83.49,
    d: 'M9.06 0V-100H75.97V-83.02H29.53V-58.86H72.48V-42.15H29.53V-16.98H76.11V0Z',
  },
  C: {
    adv: 101.68,
    d: 'M52.75 1.34Q39.46 1.34 28.96 -4.7Q18.46 -10.74 12.38 -22.21Q6.31 -33.69 6.31 -49.93Q6.31 -66.24 12.42 -77.75Q18.52 -89.26 29.06 -95.3Q39.6 -101.34 52.75 -101.34Q61.28 -101.34 68.62 -98.96Q75.97 -96.58 81.68 -92.01Q87.38 -87.45 91.01 -80.84Q94.63 -74.23 95.77 -65.77H75.03Q74.36 -69.93 72.45 -73.12Q70.54 -76.31 67.68 -78.56Q64.83 -80.81 61.14 -81.98Q57.45 -83.15 53.15 -83.15Q45.37 -83.15 39.5 -79.26Q33.62 -75.37 30.37 -67.95Q27.11 -60.54 27.11 -49.93Q27.11 -39.13 30.4 -31.74Q33.69 -24.36 39.53 -20.6Q45.37 -16.85 53.09 -16.85Q57.38 -16.85 61.04 -18.02Q64.7 -19.19 67.62 -21.44Q70.54 -23.69 72.45 -26.91Q74.36 -30.13 75.1 -34.23H95.84Q95.03 -27.25 91.71 -20.87Q88.39 -14.5 82.89 -9.46Q77.38 -4.43 69.8 -1.54Q62.21 1.34 52.75 1.34Z',
  },
};

/** 每行字母在 64 网格里的高度、基线、字距 */
const AIEC_CAP = 15.5;
const AIEC_TRACK = -0.6;
/** 一行排：AIEC 连成一个词，上下留白各约 26 单位，不塞满方块 */
const AIEC_ROWS = [{ letters: ['A', 'I', 'E', 'C'], baseline: 39.5 }];

function aiecLetters() {
  const sc = AIEC_CAP / 100;
  return AIEC_ROWS.map(({ letters, baseline }) => {
    const widths = letters.map((ch) => AIEC_GLYPHS[ch].adv * sc);
    const total = widths.reduce((s, w) => s + w, 0) + AIEC_TRACK * (letters.length - 1);
    let x = (64 - total) / 2;
    return letters
      .map((ch, i) => {
        const d = `<path d="${AIEC_GLYPHS[ch].d}" transform="translate(${x.toFixed(2)} ${baseline}) scale(${sc.toFixed(4)})"/>`;
        x += widths[i] + AIEC_TRACK;
        return d;
      })
      .join('');
  }).join('');
}

function platePath({ rx = 14 } = {}) {
  return `M${rx} 0 H${64 - rx} A${rx} ${rx} 0 0 1 64 ${rx} V${64 - rx} A${rx} ${rx} 0 0 1 ${64 - rx} 64 H${rx} A${rx} ${rx} 0 0 1 0 ${64 - rx} V${rx} A${rx} ${rx} 0 0 1 ${rx} 0 Z`;
}

function monogramIconSvg({ rounded = true } = {}) {
  const plate = rounded ? platePath() : 'M0 0 H64 V64 H0 Z';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">',
    `  <path d="${plate}" fill="#2b4fe0"/>`,
    `  <g fill="#ffffff">${aiecLetters()}</g>`,
    '</svg>',
  ].join('\n');
}

const roundedIcon = monogramIconSvg();
const squareIcon = monogramIconSvg({ rounded: false });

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
