// Sitemap of every built page. New landing pages are picked up automatically; design studies (/b/, /c/) are not.
import type { APIRoute } from 'astro';
import { SITE } from '../lib/site';

const pages = import.meta.glob('./**/*.astro', { eager: true });

export const GET: APIRoute = () => {
  const today = new Date().toISOString().slice(0, 10);
  const urls = Object.keys(pages)
    .filter((p) => !p.includes('[') && !/^\.\/(b|c)\//.test(p))
    .map((p) => p.replace(/^\.\//, '/').replace(/index\.astro$/, '').replace(/\.astro$/, '/'))
    .sort();
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${new URL(u, SITE.url).href}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
