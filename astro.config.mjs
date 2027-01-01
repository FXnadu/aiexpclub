// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { siteConfig } from './src/shared/config/site.ts';

// https://docs.astro.build/en/guides/configuring-astro/
export default defineConfig({
  // 站点地址唯一来源：src/shared/config/site.ts
  site: siteConfig.url,
  // 目录式 URL 统一带结尾斜杠，canonical 与 sitemap 保持一致
  trailingSlash: 'always',
  integrations: [
    sitemap({
      // 404 / 500 等错误页不进入 sitemap；
      // 以后新增 noindex 页面（草稿、后台等）时在此补充过滤规则。
      filter: (page) => !/^\/(404|500|draft\/)/.test(new URL(page).pathname),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
