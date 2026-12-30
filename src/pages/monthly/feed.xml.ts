import type { APIRoute } from 'astro';
import { buildMonthlyFeed } from '@/features/monthly';

/** 社群月报的 RSS 订阅地址：/monthly/feed.xml */
export const GET: APIRoute = () =>
  new Response(buildMonthlyFeed(), {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
