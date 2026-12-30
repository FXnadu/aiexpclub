import type { APIRoute } from 'astro';
import { siteConfig } from '@/shared/config/site';
import { buildRobotsTxt } from '@/shared/seo/robots-txt';

export const GET: APIRoute = ({ site }) =>
  new Response(buildRobotsTxt({ siteUrl: site?.origin ?? siteConfig.url }), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
