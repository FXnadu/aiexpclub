import type { APIRoute } from 'astro';
import { siteConfig } from '@/shared/config/site';

const manifest = {
  id: '/',
  name: `${siteConfig.name} · ${siteConfig.nameZh}`,
  short_name: siteConfig.shortName,
  description: siteConfig.description,
  lang: siteConfig.locale,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  display_override: ['standalone', 'minimal-ui'],
  background_color: '#f9f7f3',
  theme_color: '#f9f7f3',
  categories: ['education', 'productivity'],
  prefer_related_applications: false,
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
  shortcuts: [
    {
      name: '成员项目',
      short_name: '项目',
      url: '/projects/',
      icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    },
    {
      name: 'Skills',
      short_name: 'Skills',
      url: '/skills/',
      icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    },
    {
      name: '提交项目',
      short_name: '提交',
      url: '/submit/',
      icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
    },
  ],
};

export const GET: APIRoute = () =>
  new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
