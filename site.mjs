// runnerhorrors.com page templates. No dependencies.
// home(stories) and story(item, stories) each return a complete HTML document.

const SITE = 'https://runnerhorrors.com';
const NAME = 'Runner Horrors';
const TAGLINE = 'Real stories of runaway GitHub Actions bills and expensive CI runners.';
const AMOUNT_NOTE = 'Reported charge before credits';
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

function head({ title, description, path, og, imageAlt, type = 'website', extra = '' }) {
  const url = SITE + path;
  const img = `${SITE}/og/${og}.png`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="theme-color" content="#0c0b0a" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f6f3ee" media="(prefers-color-scheme: light)">
<meta name="color-scheme" content="dark light">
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
${extra}<script src="/app.js" defer></script>
</head>`;
}

const logo = `<a class="brand" href="/" aria-label="${NAME} home">
  <span class="brand-mark" aria-hidden="true"><span></span></span>
  <span class="brand-name">runner<b>horrors</b></span>
</a>`;

function topbar() {
  return `<header class="topbar">
  <div class="wrap topbar-in">
    ${logo}
    <a class="btn btn-ghost" href="#submit"><span class="wide">Submit your horror story</span><span class="narrow">Submit a story</span></a>
  </div>
</header>`;
}

function submitBlock() {
  return `<section class="submit" id="submit" aria-labelledby="submit-h">
  <div class="submit-in">
    <h2 id="submit-h">Submit your horror story</h2>
    <p>Got a CI bill that ruined your week? Open a pull request with the story and a link to the original post, issue or invoice thread so readers can check it.</p>
    <div class="submit-actions">
      <a class="btn btn-primary" href="${PR_URL}" rel="noopener">Open a pull request</a>
      <a class="btn btn-ghost" href="${X_URL}" rel="noopener">Send it on X</a>
    </div>
  </div>
</section>`;
}

function footer() {
  return `<footer class="footer">
  <div class="wrap footer-in">
    <p>Curated by <a href="${HOMEMADE}">Homemade</a>. Stories belong to their authors and every entry links to its source.</p>
    <p class="footer-links"><a href="${PR_URL}" rel="noopener">Submit your horror story</a><a href="${X_URL}" rel="noopener">@tunctn_ on X</a></p>
  </div>
</footer>`;
}

function row(s) {
  return `<li class="row">
  <a class="row-link" href="${slugPath(s)}">
    <time class="row-date" datetime="${esc(s.date)}">${fmtDate(s.date)}</time>
    <span class="row-main">
      <span class="row-title">${esc(s.title)}</span>
      <span class="row-summary">${esc(s.summary)}</span>
      <span class="row-meta">${esc(s.author)} <span aria-hidden="true">·</span> ${esc(s.source)}</span>
    </span>
    <span class="row-amount"><span class="amt" title="${AMOUNT_NOTE}">${esc(s.amount)}</span></span>
  </a>
</li>`;
}

export function home(stories) {
  const list = byDate(stories);
  const t = totals(list);
  const desc = `${t.count} GitHub Actions and CI billing horror stories with sources. At least ${t.label.slice(0, -1)} in reported charges before credits.`;
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${NAME}: CI runner billing horror stories`,
    description: desc,
    url: SITE + '/',
    image: `${SITE}/og/home.png`,
    publisher: { '@type': 'Organization', name: 'Homemade', url: HOMEMADE },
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
    title: `${NAME}: CI runner billing horror stories`,
    description: desc,
    path: '/',
    og: 'home',
    imageAlt: `Runner Horrors. ${t.label} in reported CI charges across ${t.count} stories.`,
    extra: `<script type="application/ld+json">${ld}</script>\n`,
  })}
<body class="home">
${topbar()}
<main>
  <section class="hero wrap">
    <h1>The CI bill nobody saw coming.</h1>
    <p class="lede">${esc(TAGLINE)} Curated by <a href="${HOMEMADE}">Homemade</a>.</p>
    <dl class="meter" aria-label="Collection totals">
      <div class="meter-cell meter-total">
        <dt>Reported charges before credits</dt>
        <dd><span class="counter" data-count="${t.total}" data-suffix="+">${esc(t.label)}</span></dd>
      </div>
      <div class="meter-cell">
        <dt>Stories</dt>
        <dd>${t.count}</dd>
      </div>
    </dl>
  </section>
  <section class="wrap" aria-labelledby="list-h">
    <h2 id="list-h" class="sr-only">All stories, newest first</h2>
    <ol class="rows">
${list.map(row).join('\n')}
    </ol>
  </section>
  <div class="wrap">${submitBlock()}</div>
</main>
${footer()}
</body>
</html>
`;
}

function shareBar(s, url) {
  const text = `${s.title} (${s.amount})`;
  const enc = encodeURIComponent;
  return `<div class="share" aria-label="Share this story">
  <button class="btn btn-primary share-native" type="button" data-share data-url="${esc(url)}" data-title="${esc(text)}" hidden>Share</button>
  <button class="btn btn-ghost" type="button" data-copy="${esc(url)}"><span class="copy-label">Copy link</span></button>
  <a class="btn btn-ghost" href="https://x.com/intent/post?text=${esc(enc(text))}&amp;url=${esc(enc(url))}" rel="noopener" target="_blank">Post on X</a>
  <a class="btn btn-ghost" href="https://bsky.app/intent/compose?text=${esc(enc(text + ' ' + url))}" rel="noopener" target="_blank">Bluesky</a>
  <a class="btn btn-ghost" href="https://www.linkedin.com/sharing/share-offsite/?url=${esc(enc(url))}" rel="noopener" target="_blank">LinkedIn</a>
  <a class="btn btn-ghost" href="https://news.ycombinator.com/submitlink?u=${esc(enc(url))}&amp;t=${esc(enc(s.title))}" rel="noopener" target="_blank">Hacker News</a>
</div>`;
}

export function story(item, stories) {
  const s = item || {};
  const path = slugPath(s);
  const url = SITE + path;
  const src = safeUrl(s.url);
  const others = byDate(stories).filter((o) => o.slug !== s.slug);
  const more = others.slice(0, 3);
  const body = (Array.isArray(s.body) ? s.body : [s.body]).filter(Boolean);
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: s.title,
    description: s.summary,
    author: { '@type': 'Organization', name: 'Homemade', url: HOMEMADE },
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
    publisher: { '@type': 'Organization', name: 'Homemade', url: HOMEMADE },
  }).replace(/</g, '\\u003c');
  return `${head({
    title: `${s.title} (${s.amount}) · ${NAME}`,
    description: s.summary,
    path,
    og: encodeURIComponent(String(s.slug || '')),
    imageAlt: `${s.amount} reported charge. ${s.title}`,
    type: 'article',
    extra: `<script type="application/ld+json">${ld}</script>\n`,
  })}
<body class="story">
${topbar()}
<main class="wrap">
  <nav class="crumb"><a href="/">← All stories</a></nav>
  <article class="article">
    <header class="article-head">
      <p class="bill"><span class="bill-amt">${esc(s.amount)}</span><span class="bill-note">${AMOUNT_NOTE}</span></p>
      <h1>${esc(s.title)}</h1>
      <p class="article-summary">${esc(s.summary)}</p>
      <dl class="facts">
        <div><dt>Told by</dt><dd>${esc(s.author)}</dd></div>
        <div><dt>Posted on</dt><dd>${esc(s.source)}</dd></div>
        <div><dt>Originally posted</dt><dd><time datetime="${esc(s.date)}">${fmtDate(s.date)}</time></dd></div>
      </dl>
    </header>
    <div class="prose">
${body.map((p) => `      <p>${esc(p)}</p>`).join('\n')}
    </div>
    <a class="source-card" href="${esc(src)}" rel="noopener nofollow" target="_blank">
      <span class="source-text">
        <span class="source-title">Read the original on ${esc(s.source)}</span>
        <span class="source-url">${esc(String(s.url || '').replace(/^https?:\/\//, ''))}</span>
      </span>
      <span class="source-arrow" aria-hidden="true">↗</span>
    </a>
    ${shareBar(s, url)}
  </article>
  ${more.length ? `<section class="more" aria-labelledby="more-h">
    <h2 id="more-h">More horror stories</h2>
    <ol class="rows">
${more.map(row).join('\n')}
    </ol>
  </section>` : ''}
  ${submitBlock()}
</main>
${footer()}
</body>
</html>
`;
}
