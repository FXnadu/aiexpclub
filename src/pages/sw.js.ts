import type { APIRoute } from 'astro';

/**
 * 构建期生成 Service Worker 脚本，并用构建时间作为缓存版本。
 * HTML 导航走 network-first 保证内容新鲜；带哈希的静态资源走 stale-while-revalidate。
 */
/** 离线时兜底的页面壳：只列站内常驻页面，成员投稿的 HTML 走网络、不预缓存 */
const PRECACHE = [
  '/',
  '/monthly/',
  '/projects/',
  '/submit/',
  '/notice/',
  '/about/',
  '/eeeee/',
  '/join/',
  '/contribute/',
  '/contributors/',
  '/feedback/',
  '/leave/',
  '/site.webmanifest',
  '/favicon.svg',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

const BUILD_VERSION = new Date().toISOString().replace(/[^0-9A-Za-z]/g, '');

function buildServiceWorker(): string {
  return `/* 自动生成于 src/pages/sw.js.ts，请勿手动修改 */
const CACHE_PREFIX = 'aiexpclub-shell-';
const CACHE_NAME = CACHE_PREFIX + ${JSON.stringify(BUILD_VERSION)};
const PRECACHE = ${JSON.stringify(PRECACHE, null, 2)};
const ASSET_PATTERN = /\\.(?:css|js|mjs|woff2?|png|jpe?g|svg|webp|ico)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirstPage(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    const shell = await cache.match('/');
    if (shell) return shell;
    return Response.error();
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then(async (response) => {
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (url.pathname.startsWith('/_astro/') || ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
`;
}

export const GET: APIRoute = () =>
  new Response(buildServiceWorker(), {
    headers: {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, max-age=0, must-revalidate',
    },
  });
