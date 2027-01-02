import { getPosts } from '../lib/content.ts';

export function GET() {
  return Response.json(getPosts().map(post => ({
    path: post.path,
    title: post.title,
    tag: post.data.tag,
    description: post.description,
    thumbnail: post.data.thumbnail,
    createdAt: post.date.getTime(),
  })));
}
