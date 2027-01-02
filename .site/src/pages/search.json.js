import { getDocuments } from '../lib/content.ts';
import { renderDocument } from '../lib/markdown.ts';

export function GET() {
  return Response.json(getDocuments().filter(page => page.path !== '/').map(page => {
    const { headings } = renderDocument(page);
    return {
      title: page.title,
      url: page.url,
      text: [page.title, page.description, ...page.tags, ...headings.map(heading => heading.title)]
        .join(' ').toLowerCase().normalize('NFC'),
    };
  }));
}
