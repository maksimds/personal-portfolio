// Checks the built pages in dist/ by reading them, without a browser, in about a second:
//   - every link and file on the site points at something that exists: other pages, sections within
//     pages (#work and the like), images, clips, the stylesheet and the scripts
//   - every page loads js/analytics.js
//   - no placeholder from the case study template (src/content/projects/_template.mdx) is left: no
//     [YOUR …] in the text and no YOUR_… in a link, an image or its alt text
// Links to other websites (LinkedIn, Google Drive, Figma) aren't checked: those sites often turn
// automated visitors away. Run it with `npm run test:pages`, after `npm run build`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(fileURLToPath(import.meta.url), '../../dist');
const SITE = 'https://dmaksimoff.com';
const pages = readdirSync(dist, { recursive: true }).map(String).filter((file) => file.endsWith('.html'));
const problems = [];

const decode = (s) => s.replace(/&#38;|&#x26;|&amp;/gi, '&').replace(/&quot;|&#34;/g, '"').replace(/&#39;/g, "'");
/** A page's markup without what isn't on the page: comments, and what's inside scripts and styles */
const markup = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<(script|style)\b[^>]*>)[\s\S]*?<\/\2>/gi, '$1</$2>');
const read = (page) => markup(readFileSync(path.join(dist, page), 'utf8'));
/** Every value of some attributes, inside tags only */
const values = (html, names) => [...html.matchAll(/<[a-z][^\s>]*(?:\s+[^\s=>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*\s*\/?>/gi)]
  .flatMap(([tag]) => [...tag.matchAll(/\s([^\s=>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)])
  .filter(([, name]) => names.includes(name.toLowerCase()))
  .map(([, name, a, b]) => ({ name: name.toLowerCase(), value: decode(a ?? b ?? '') }));

const html = new Map(pages.map((page) => [page, read(page)]));
const ids = new Map([...html].map(([page, text]) => [page, new Set(values(text, ['id']).map(({ value }) => value))]));

for (const [page, text] of html) {
  const problem = (what) => problems.push(`${page}: ${what}`);
  const url = new URL(page.split(path.sep).join('/'), `${SITE}/`);

  const refs = values(text, ['href', 'src', 'srcset', 'poster']).flatMap(({ name, value }) =>
    name === 'srcset' ? value.split(',').map((part) => part.trim().split(/\s+/)[0]) : [value]);
  for (const ref of new Set(refs)) {
    let target;
    try { target = new URL(ref, url); } catch { problem(`"${ref}" isn't an address`); continue; }
    if (target.origin !== SITE) continue;    // mailto:, other websites
    const file = decodeURIComponent(target.pathname).slice(1) || 'index.html';
    const onDisk = path.join(dist, file);
    if (!existsSync(onDisk) || !statSync(onDisk).isFile()) { problem(`"${ref}" points at a file that doesn't exist`); continue; }
    const id = decodeURIComponent(target.hash.slice(1));
    const there = ids.get(path.normalize(file));
    if (id && there && !there.has(id)) problem(`"${ref}": there's no id="${id}" on that page`);
  }

  if (!values(text, ['src']).some(({ value }) => value.endsWith('js/analytics.js'))) problem("doesn't load js/analytics.js");

  const words = text.replace(/<[^>]+>/g, ' ').match(/\[YOUR[^\]]*\]/g) ?? [];
  const attrs = values(text, ['href', 'src', 'alt']).map(({ value }) => value).filter((value) => value.includes('YOUR'));
  for (const left of [...words, ...attrs]) problem(`a placeholder is left: ${left}`);
}

if (!html.has('index.html')) problems.push('index.html is missing: run `npm run build` first');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${pages.length} pages: every link and file exists, analytics is on every page, no placeholders left`);
