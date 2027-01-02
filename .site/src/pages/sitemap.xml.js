import { getPosts, sitePath } from '../lib/content.ts';

export function GET({ site }) {
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const entries = [{ url: sitePath('/') }, { url: sitePath('/books/') }, { url: sitePath('/About/') }, ...getPosts()];
  const urls = entries.map(({ url, date }) => `  <url><loc>${escape(new URL(url, site).href)}</loc>${date ? `<lastmod>${date.toISOString()}</lastmod>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
