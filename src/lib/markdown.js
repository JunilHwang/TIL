import { readFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import container from 'markdown-it-container';
import { full as emoji } from 'markdown-it-emoji';
import plantuml from 'markdown-it-plantuml';
import underline from 'markdown-it-underline';
import taskLists from 'markdown-it-task-lists';
import hljs from 'highlight.js';
import { parse } from 'node-html-parser';
import linkPreview from '../../scripts/markdown-it-link-preview.mjs';
import { root, resolveLink } from './content.js';

// Match the heading IDs of the VuePress site so existing fragment links still work.
const slugify = value => value.normalize('NFKD')
  .replace(/[\u0300-\u036f\u0000-\u001f]/g, '')
  .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .replace(/^(\d)/, '_$1')
  .toLowerCase();

const markdown = new MarkdownIt({
  html: true,
  linkify: true,
  highlight(code, info) {
    return info && hljs.getLanguage(info)
      ? hljs.highlight(code, { language: info }).value
      : '';
  },
})
  .use(plantuml, { server: 'https://www.plantuml.com/plantuml' })
  .use(underline)
  .use(taskLists)
  .use(emoji)
  .use(linkPreview)
  .use(anchor, { slugify, permalink: anchor.permalink.linkInsideHeader({ symbol: '#', placement: 'before', ariaHidden: true }) });

const renderFence = markdown.renderer.rules.fence;
markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
  const token = tokens[index];
  const { info } = token;
  const language = info.trim().split(/[\s:{]/, 1)[0];
  const lineCount = token.content.replace(/\n$/, '').split('\n').length;
  const ranges = (info.match(/\{([\d,\s-]+)\}/)?.[1] ?? '').split(',').flatMap(part => {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    return match ? [[Number(match[1]), Number(match[2] ?? match[1])]] : [];
  });
  const showNumbers = !info.includes(':no-line-numbers') &&
    (lineCount > 1 || info.includes(':line-numbers'));

  token.info = language;
  const code = renderFence(tokens, index, options, env, renderer);
  token.info = info;
  if (!showNumbers && !ranges.length) return code;

  const numbers = [];
  const highlights = [];
  for (let line = 1; line <= lineCount; line++) {
    if (showNumbers) numbers.push(`<span>${line}</span>`);
    if (ranges.some(([start, end]) => line >= start && line <= end)) {
      highlights.push(`<span style="--code-line:${line - 1}"></span>`);
    }
  }

  const gutter = showNumbers ? `<div class="line-numbers" aria-hidden="true">${numbers.join('')}</div>` : '';
  const overlay = highlights.length ? `<div class="highlight-lines" aria-hidden="true">${highlights.join('')}</div>` : '';
  return `<div class="code-block${showNumbers ? ' line-numbers-mode' : ''}">${overlay}${gutter}${code}</div>\n`;
};

for (const [type, title] of Object.entries({ tip: 'TIP', warning: 'WARNING', danger: 'DANGER', details: 'Details', demo: '예제' })) {
  markdown.use(container, type, {
    render(tokens, index) {
      const token = tokens[index];
      const label = markdown.utils.escapeHtml(token.info.trim().slice(type.length).trim() || title);
      if (type === 'details') return token.nesting === 1 ? `<details class="custom-container details"><summary>${label}</summary>\n` : '</details>\n';
      return token.nesting === 1 ? `<div class="custom-container ${type}"><p class="custom-container-title">${type === 'demo' ? title : label}</p>\n` : '</div>\n';
    },
  });
}

markdown.block.ruler.before('paragraph', 'import_code', (state, start, _end, silent) => {
  const line = state.src.slice(state.bMarks[start] + state.tShift[start], state.eMarks[start]);
  const match = /^<<<\s+@\/(\S+)\s*$/.exec(line);
  if (!match) return false;
  if (silent) return true;

  const file = resolve(root, match[1]);
  if (!file.startsWith(resolve(root) + sep)) return false;
  const token = state.push('fence', 'code', 0);
  token.info = extname(file).slice(1);
  token.content = readFileSync(file, 'utf8');
  state.line = start + 1;
  return true;
});

export function renderDocument(document) {
  const content = parse(markdown.render(document.content));
  for (const node of content.querySelectorAll('[href], [src], [poster]')) {
    for (const attribute of ['href', 'src', 'poster']) {
      const value = node.getAttribute(attribute);
      if (value) node.setAttribute(attribute, resolveLink(value, document.file));
    }
  }

  const headings = content.querySelectorAll('h2[id], h3[id], h4[id], h5[id], h6[id]').map(node => ({
    id: node.id,
    level: Number(node.tagName.slice(1)),
    title: node.textContent.replace(/^#\s*/, '').trim(),
  }));
  return { html: content.toString(), headings, hasTitle: Boolean(content.querySelector('h1')) };
}
