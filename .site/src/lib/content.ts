import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, posix } from 'node:path';
import glob from 'glob';
import matter from 'gray-matter';

interface Book {
  title: string;
  author: string;
  cover: string;
  status?: string;
  color?: string;
  ink?: string;
  quote?: string;
  url?: string;
}

type Frontmatter = Record<string, unknown> & { book?: Book };

export const root = process.cwd() + '/';
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const siteName = '개발자 황준일';
export const siteDescription = 'Today I learned';

const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');
export const sitePath = (path: string) => base + path;

export function documentPath(file: string) {
  if (file === 'README.md') return '/';
  if (file.endsWith('/README.md')) return '/' + file.slice(0, -'README.md'.length);
  return '/' + file.replace(/\.md$/i, '.html');
}

export function gitDate(file: string, created = false) {
  try {
    const date = execFileSync('git', ['log', ...(created ? ['--follow', '--diff-filter=A'] : []), '--format=%aI', '-1', '--', file], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (date) return new Date(date);
  } catch {
    // A source archive can be built without Git history.
  }
  return undefined;
}

function parseDate(value: unknown, file: string) {
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    // The original publication dates without a timezone are Korean local time.
    const local = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value);
    const date = new Date(local ? value.replace(' ', 'T') + '+09:00' : value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return gitDate(file, true) ?? statSync(root + file).mtime;
}

function readDocuments() {
  const files = glob.sync('**/*.md', {
    cwd: root,
    ignore: ['node_modules/**', 'dist/**', '.site/**'],
    nodir: true,
  });
  return files.map(file => {
    const { data: frontmatter, content } = matter(readFileSync(root + file, 'utf8'));
    const data: Frontmatter = frontmatter;
    const path = documentPath(file);
    const page = {
      file, path, url: sitePath(encodePath(path)), content, data,
      title: String(data.title || (file === 'README.md' ? siteName : file.split('/').at(-2) ?? file)),
      description: String(data.description || ''),
      tags: String(data.tag || '').split(',').map(tag => tag.trim()).filter(Boolean),
      thumbnail: data.thumbnail ? resolveLink(String(data.thumbnail), file) : undefined,
    };
    return file === 'README.md'
      ? { ...page, date: null }
      : { ...page, date: parseDate(data.date, file) };
  });
}

const buildDocuments = import.meta.env.PROD ? readDocuments() : undefined;
const allDocuments = () => buildDocuments ?? readDocuments();
type ContentDocument = ReturnType<typeof readDocuments>[number];

// A book can be on the shelf before its review is written.
const shelfOnly = (page: ContentDocument) => page.data.book && !page.content.trim();
export const getDocuments = () => allDocuments().filter(page => !shelfOnly(page));
export const getBooks = () => allDocuments()
  .flatMap(page => {
    const { book, disabledPost } = page.data;
    return book && !disabledPost ? [{ page, book }] : [];
  })
  .sort((a, b) => (b.page.date?.getTime() ?? 0) - (a.page.date?.getTime() ?? 0) ||
    a.page.path.localeCompare(b.page.path))
  .map(({ page, book }) => ({
    ...book,
    cover: resolveLink(book.cover, page.file),
    review: shelfOnly(page) ? undefined : page.url,
  }));
export const getPosts = (documents = getDocuments()) => documents
  .filter(page => page.date !== null)
  .filter(page => page.data.title && !page.data.disabledPost)
  .sort((a, b) => b.date.getTime() - a.date.getTime() || a.path.localeCompare(b.path));

export function resolveLink(link: string, file: string) {
  if (!link || /^(?:[a-z][a-z\d+.-]*:|\/\/|[?#])/i.test(link)) return link;
  const match = /^([^?#]*)(.*)$/.exec(link);
  if (!match) return link;
  const [, pathname, suffix] = match;
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return link;
  }
  const absolute = decoded.startsWith('/');
  if (absolute && (decoded === base || decoded.startsWith(base + '/'))) return link;
  const relative = decoded.startsWith('~/')
    ? decoded.slice(2)
    : posix.normalize(posix.join(absolute ? '' : dirname(file), decoded)).replace(/^\//, '');
  if (relative === '..' || relative.startsWith('../')) return link;
  if (/\.md$/i.test(relative)) return sitePath(encodePath(documentPath(relative))) + suffix;
  if (relative === '.') return sitePath('/') + suffix;
  return sitePath('/' + encodePath(relative)) + suffix;
}
