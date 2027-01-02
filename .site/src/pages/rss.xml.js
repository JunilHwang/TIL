import rss from '@astrojs/rss';
import { getPosts, siteName, siteDescription, sitePath } from '../lib/content.ts';

export function GET({ site }) {
  return rss({
    title: siteName,
    description: siteDescription,
    site: new URL(sitePath('/'), site),
    customData: '<language>ko-KR</language>',
    items: getPosts().slice(0, 20).map(post => ({
      title: post.title,
      // The RSS library uses this URL as the GUID. Keep the published Unicode path intact.
      link: site.origin + sitePath(post.path),
      description: post.description,
      pubDate: post.date,
      categories: post.tags,
    })),
  });
}
