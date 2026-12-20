import { labels } from './tags.mjs';
// runnerhorrors.com page templates. No dependencies beyond Node built-ins.
// home(stories) and story(item, stories) each return a complete HTML document.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://runnerhorrors.com';
const NAME = 'Runner Horrors 🏃‍➡️💀';
const CURATOR = { '@type': 'Person', name: 'Tunç', url: 'https://x.com/tunctn_' };
const X_URL = 'https://x.com/tunctn_';
const PR_URL = 'https://github.com/usehomemade/runnerhorrors/new/main/stories';
const HOMEMADE = 'https://homemade.dev';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '#');
const slugPath = (s) => `/stories/${encodeURIComponent(String(s.slug || ''))}/`;

function fmtDate(d) {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(d || ''));
  if (!m) return esc(d);
  const mon = MONTHS[Number(m[2]) - 1] || m[2];
  return m[3] ? `${mon} ${Number(m[3])}, ${m[1]}` : `${mon} ${m[1]}`;
}

const amountNum = (a) => Number(String(a || '').replace(/[^0-9.]/g, '')) || 0;
// Amounts are the lowest charge each source reported, so the sum is a floor.
export function totals(stories) {
  const list = stories || [];
  const total = Math.floor(list.reduce((n, s) => n + amountNum(s.amount), 0));
  return { count: list.length, total, label: '$' + total.toLocaleString('en-US') + '+' };
}

const byDate = (list) => [...(list || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));

function head({ title, description, path: pagePath, og, imageAlt, type = 'website', extra = '', script = false }) {
  const url = SITE + pagePath;
  const img = `${SITE}/og/${og}.png`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="alternate" type="application/rss+xml" title="Runner Horrors" href="${SITE}/rss.xml">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#101213">
<meta name="color-scheme" content="dark">
<meta property="og:site_name" content="${NAME}">
<meta property="og:type" content="${type}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(img)}">
<meta name="twitter:image:alt" content="${esc(imageAlt)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
${extra}${script ? '<script src="/app.js" defer></script>\n' : ''}</head>`;
}

const credit = `<footer>Inspired by <a href="https://serverlesshorrors.com/" target="_blank" rel="noopener">Serverless Horrors</a>, made by <a href="https://x.com/heyandras" target="_blank" rel="noopener">András</a>.</footer>`;

function source(s) {
  return `<p class="meta">${esc(s.author)} · <time datetime="${esc(s.date)}">${fmtDate(s.date)}</time> <a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">Original post on ${esc(s.source)} ↗</a></p>`;
}

function item(s) {
  return `<li>
    <h2><a href="${slugPath(s)}">${esc(s.title).replace(/\$[0-9][0-9,.]*/g, match => `<span>${match}</span>`)}</a></h2>
    <p><b>TL;DR</b> ${esc(s.summary)}</p>
    ${source(s)}
  ${tagLinks(s)}
  </li>`;
}

export function home(stories) {
  const list = byDate(stories);
  const t = totals(list);
  const desc = `${t.count} GitHub Actions and CI billing horror stories with sources. At least ${t.label.slice(0, -1)} in reported charges before credits.`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: NAME,
    description: desc,
    url: SITE + '/',
    image: `${SITE}/og/home.png`,
    publisher: CURATOR,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: list.length,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      itemListElement: list.map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: SITE + slugPath(s),
        name: s.title,
      })),
    },
  }).replace(/</g, '\\u003c');
  return `${head({
    title: NAME,
    description: desc,
    path: '/',
    og: 'home',
    imageAlt: "Runner Horrors 🏃‍➡️💀. A kitten typing on a keyboard. I fixed ur typo. That’ll be $2,000.",
    extra: `<script type="application/ld+json">${ld}</script>\n`,
  })}
<body>
<main>
<header>
  <div class="intro">
    <h1>Runner Horrors <span>🏃‍➡️💀</span></h1>
    <p>I collect CI bills that made developers double-check the decimal point.</p>
    <p class="byline">I’m <a href="${X_URL}" target="_blank" rel="noopener">Tunç</a>. I build <a href="${HOMEMADE}" target="_blank" rel="noopener">Homemade</a>, <a href="https://smilecv.com" target="_blank" rel="noopener">SmileCV</a>, <a href="https://progressplus.app" target="_blank" rel="noopener">Progress+</a> and <a href="https://ghosthand.homemade.dev" target="_blank" rel="noopener">Ghosthand</a>.</p>
    <nav aria-label="Submit a story or subscribe">
      <a href="${X_URL}" target="_blank" rel="noopener">Send me a story on X</a>
      <a href="${PR_URL}" target="_blank" rel="noopener">Open a PR</a>
      <a href="/rss.xml" target="_blank" rel="noopener">RSS</a>
    </nav>
  </div>
  <figure class="meme">
    <div>
      <img src="/keyboard-cat.jpg" width="800" height="600" alt="A tiny kitten typing on a keyboard">
      <span>I FIXED UR TYPO</span>
      <span>THAT’LL BE $2,000</span>
    </div>
  </figure>
</header>
${tabs(false)}
<ol class="list">
${list.map(item).join('\n')}
</ol>

</main>
${credit}
</body>
</html>
`;
}

// Original post screenshot, captured into public/sources/{slug}.png.
const SOURCES_DIR = fileURLToPath(new URL('./public/sources/', import.meta.url));
function pngSize(file) {
  try {
    const b = readFileSync(file);
    if (b.length > 24 && b.toString('ascii', 12, 16) === 'IHDR') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  } catch {}
  return null;
}
function screenshot(s, src) {
  const slug = String(s.slug || '');
  if (!/^[a-z0-9-]+$/.test(slug)) return '';
  const file = path.join(SOURCES_DIR, `${slug}.png`);
  if (!existsSync(file)) return '';
  const size = pngSize(file);
  const img = `/sources/${slug}.png`;
  const alt = `Screenshot of the original ${s.source} post by ${s.author}: ${s.title}`;
  return `<figure>
  <a href="${img}"><img src="${img}" alt="${esc(alt)}"${size ? ` width="${size.w}" height="${size.h}"` : ''} decoding="async"></a>
  <figcaption>Screenshot from <a href="${esc(src)}" target="_blank" rel="noopener">${esc(s.author)} on ${esc(s.source)}</a></figcaption>
</figure>`;
}

export function story(itemIn) {
  const s = itemIn || {};
  const pagePath = slugPath(s);
  const url = SITE + pagePath;
  const src = safeUrl(s.url);
  const body = (Array.isArray(s.body) ? s.body : [s.body]).filter(Boolean);
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: s.title,
    description: s.summary,
    author: CURATOR,
    url,
    mainEntityOfPage: url,
    image: `${SITE}/og/${s.slug}.png`,
    isBasedOn: src === '#' ? undefined : {
      '@type': 'CreativeWork',
      url: src,
      author: s.author,
      datePublished: s.date,
      provider: s.source,
    },
    publisher: CURATOR,
  }).replace(/</g, '\\u003c');
  return `${head({
    title: `${s.title} · ${NAME}`,
    description: s.summary,
    path: pagePath,
    og: encodeURIComponent(String(s.slug || '')),
    imageAlt: `${s.title}. A kitten typing on a keyboard. I fixed ur typo. That’ll be $2,000.`,
    type: 'article',
    extra: `<script type="application/ld+json">${ld}</script>\n`,
    script: true,
  })}
<body>
<main class="reading">
<p class="back"><a href="/">← ${NAME}</a></p>
<article>
  <h1>${esc(s.title)}</h1>
  ${source(s)}
  ${tagLinks(s)}
  <p><b>TL;DR</b> ${esc(s.summary)}</p>
  ${screenshot(s, src)}
${body.map((p) => `  <p>${esc(p)}</p>`).join('\n')}
  <p class="actions"><button type="button" data-copy="${esc(url)}" aria-live="polite">Copy link</button> · <a href="https://x.com/intent/post?text=${encodeURIComponent(s.title)}&amp;url=${encodeURIComponent(url)}" target="_blank" rel="noopener">Share on X</a></p>
</article>
</main>
</body>
</html>`;
}

function tabs(tags) {
  return `<nav class="tabs" aria-label="Browse">
    <a href="/"${tags ? '' : ' aria-current="page"'}>Stories</a>
    <a href="/tags/"${tags ? ' aria-current="true"' : ''}>Tags</a>
  </nav>`;
}

function tagLinks(s) {
  return `<div class="tags">${s.tags.map(tag =>
    `<a href="/tags/${tag}/" rel="tag">#${esc(labels[tag])}</a>`).join(' ')}</div>`;
}

export function archive(stories, route) {
  const tag = route.split('/')[2];
  const title = labels[tag] || 'Tags';
  const content = tag
    ? byDate(stories.filter(s => s.tags.includes(tag))).map(item).join('')
    : Object.entries(labels).sort((a,b) => a[1].localeCompare(b[1])).map(([key,label]) => {
        const count = stories.filter(s => s.tags.includes(key)).length;
        return count ? `<li><a href="/tags/${key}/">${esc(label)} <span>${count}</span></a></li>` : '';
      }).join('');
  return `${head({title: title + ' · ' + NAME, path: route, og: 'home', imageAlt: NAME,
    description: tag ? `CI runner billing stories about ${title}, with original posts and screenshots.` : 'Browse CI runner billing stories by topic.'})}
<body><main class="archive">
<p class="back"><a href="/">← ${NAME}</a></p>
<h1>${esc(title)}</h1>
${tabs(true)}
<ol class="${tag ? 'list' : 'topics'}">${content}</ol>
</main></body></html>`;
}
