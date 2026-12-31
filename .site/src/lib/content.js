import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, posix } from 'node:path';
import glob from 'glob';
import matter from 'gray-matter';

export const root = process.cwd() + '/';
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const siteName = '개발자 황준일';
export const siteDescription = 'Today I learned';

const encodePath = path => path.split('/').map(encodeURIComponent).join('/');
export const sitePath = path => base + path;

export function documentPath(file) {
  if (file === 'README.md') return '/';
  if (file.endsWith('/README.md')) return '/' + file.slice(0, -'README.md'.length);
  return '/' + file.replace(/\.md$/i, '.html');
}

export function gitDate(file, created = false) {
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

function parseDate(value, file) {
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
  return glob.sync('**/*.md', {
    cwd: root,
    ignore: ['node_modules/**', 'dist/**', '.site/**'],
    nodir: true,
  }).map(file => {
    const { data, content } = matter(readFileSync(root + file, 'utf8'));
    const path = documentPath(file);
    return {
      file, path, url: sitePath(encodePath(path)), content, data,
      title: String(data.title || (file === 'README.md' ? siteName : file.split('/').at(-2) ?? file)),
      description: String(data.description || ''),
      tags: String(data.tag || '').split(',').map(tag => tag.trim()).filter(Boolean),
      date: file === 'README.md' ? null : parseDate(data.date, file),
      thumbnail: data.thumbnail ? resolveLink(String(data.thumbnail), file) : undefined,
    };
  });
}

const buildDocuments = import.meta.env.PROD ? readDocuments() : undefined;
const allDocuments = () => buildDocuments ?? readDocuments();
// A book can be on the shelf before its review is written.
const shelfOnly = page => page.data.book && !page.content.trim();
export const getDocuments = () => allDocuments().filter(page => !shelfOnly(page));
export const getBooks = () => allDocuments()
  .filter(page => page.data.book && !page.data.disabledPost)
  .sort((a, b) => b.date - a.date || a.path.localeCompare(b.path))
  .map(page => ({
    ...page.data.book,
    cover: resolveLink(page.data.book.cover, page.file),
    review: shelfOnly(page) ? undefined : page.url,
  }));
export const getPosts = (documents = getDocuments()) => documents
  .filter(page => page.file !== 'README.md' && page.data.title && !page.data.disabledPost)
  .sort((a, b) => b.date - a.date || a.path.localeCompare(b.path));

export function resolveLink(link, file) {
  if (!link || /^(?:[a-z][a-z\d+.-]*:|\/\/|[?#])/i.test(link)) return link;
  const [, pathname, suffix] = /^([^?#]*)(.*)$/.exec(link);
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
