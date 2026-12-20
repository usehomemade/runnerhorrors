import { labels, tagPaths } from "./tags.mjs";
// Static site build: stories/*.json + site.mjs -> dist/
// Usage: node build.mjs   (or import { build } for tests)
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

export const SITE_URL = "https://runnerhorrors.com";
const STRING_FIELDS = ["title", "amount", "author", "source", "url", "date", "summary"];
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

export function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function validateStory(data, file) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(`${file}: story must be a JSON object`);
  }
  if (!Array.isArray(data.tags) || !data.tags.length || new Set(data.tags).size !== data.tags.length ||
      !data.tags.every(tag => typeof tag === "string" && Object.hasOwn(labels, tag))) {
    errors.push('"tags" must contain unique tag names from tags.mjs');
  }
  for (const field of STRING_FIELDS) {
    if (typeof data[field] !== "string" || data[field].trim() === "") {
      errors.push(`"${field}" must be a non-empty string`);
    }
  }
  if (
    !Array.isArray(data.body) ||
    data.body.length === 0 ||
    !data.body.every((p) => typeof p === "string" && p.trim() !== "")
  ) {
    errors.push(`"body" must be a non-empty array of non-empty paragraph strings`);
  }
  if (typeof data.date === "string" && data.date && !DATE_RE.test(data.date)) {
    errors.push(`"date" must be YYYY-MM-DD or YYYY-MM, got "${data.date}"`);
  } else if (typeof data.date === "string" && data.date.length === 10) {
    const d = new Date(`${data.date}T00:00:00Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== data.date) {
      errors.push(`"date" is not a real calendar date: "${data.date}"`);
    }
  }
  if (typeof data.url === "string" && data.url) {
    let ok = false;
    try {
      ok = new URL(data.url).protocol === "https:";
    } catch {}
    if (!ok) errors.push(`"url" must be an HTTPS URL, got "${data.url}"`);
  }
  if (errors.length) throw new Error(`${file}: ${errors.join("; ")}`);
}

// Sort key: YYYY-MM sorts as the first of the month.
const dateKey = (date) => (date.length === 7 ? `${date}-01` : date);

export async function loadStories(storiesDir) {
  const files = (await readdir(storiesDir)).filter((f) => f.endsWith(".json")).sort();
  const stories = [];
  for (const file of files) {
    const slug = path.basename(file, ".json");
    if (!SLUG_RE.test(slug)) {
      throw new Error(`${file}: filename must be kebab-case (a-z, 0-9, single hyphens)`);
    }
    let data;
    try {
      data = JSON.parse(await readFile(path.join(storiesDir, file), "utf8"));
    } catch (err) {
      throw new Error(`${file}: invalid JSON (${err.message})`);
    }
    validateStory(data, file);
    stories.push({ ...data, slug });
  }
  stories.sort(
    (a, b) => dateKey(b.date).localeCompare(dateKey(a.date)) || a.slug.localeCompare(b.slug),
  );
  return stories;
}

// Split text into lines of at most maxChars, max maxLines (last line ellipsized).
export function wrapText(text, maxChars, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s.,;:!?-]+$/, "")}…`;
    return kept;
  }
  return lines;
}

// Reserve the left half for the same illustration readers see on the homepage.
export function ogSvg({ title, amount }) {
  const lines = wrapText(title, 21, 5);
  const y = 282 - (lines.length - 1) * 31;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <title>Runner Horrors · ${escapeXml(title)} ${escapeXml(amount || "")}</title>
    <rect width="1200" height="630" fill="#101213"/>
    <g font-family="Helvetica Neue,Arial,sans-serif">
      ${lines.map((line,i) => `<text x="605" y="${y + 62*i}" fill="#f8f8f8" font-weight="700" font-size="49" letter-spacing="-1">${escapeXml(line)}</text>`).join("")}
      <text x="605" y="${y + lines.length*62 + 12}" fill="#92d9be" font-size="30">runnerhorrors.com</text>
    </g>
  </svg>`;
}

async function renderOg(svg, file, logo) {
  const card = sharp(Buffer.from(svg));
  if (logo) card.composite([{ input: logo, left: 48, top: 124 }]);
  await card.png().toFile(file);
}

function permalink(s) {
  return `${SITE_URL}/stories/${s.slug}/`;
}

// Source dates describe the original posts, not the last update of these pages.
export function sitemapXml(stories) {
  const links = [SITE_URL + "/", ...stories.map(permalink), ...tagPaths(stories).map(p => SITE_URL + p)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${links.map(url => `  <url><loc>${escapeXml(url)}</loc></url>`).join("\n")}
</urlset>\n`;
}

export function rssXml(stories) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Runner Horrors</title>
  <link>${SITE_URL}/</link>
  <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
  <description>Real stories of runaway CI bills, collected by Tunç.</description>
  <language>en</language>
${stories.map(s => `  <item>
    <title>${escapeXml(s.title)}</title>
    <link>${permalink(s)}</link>
    <guid isPermaLink="true">${permalink(s)}</guid>
    <description>${escapeXml(s.summary)}</description>
  </item>`).join("\n")}
</channel>
</rss>\n`;
}

export function robotsTxt() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

function assertHtml(html, where) {
  if (typeof html !== "string" || !html.trim()) {
    throw new Error(`site.mjs ${where} must return a non-empty HTML string`);
  }
  return html;
}

export async function build({
  root = path.dirname(fileURLToPath(import.meta.url)),
  out = path.join(root, "dist"),
  sitePath = path.join(root, "site.mjs"),
} = {}) {
  const site = await import(pathToFileURL(sitePath).href);
  if (typeof site.home !== "function" || typeof site.story !== "function") {
    throw new Error("site.mjs must export home(stories) and story(item, stories)");
  }
  const stories = await loadStories(path.join(root, "stories"));

  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });

  const publicDir = path.join(root, "public");
  if (await exists(publicDir)) await cp(publicDir, out, { recursive: true });

  await writeFile(path.join(out, "index.html"), assertHtml(await site.home(stories), "home()"));
  await mkdir(path.join(out, "og"), { recursive: true });
  const mascot = path.join(publicDir, "keyboard-cat.jpg");
  const caption = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="510" height="383">
    <g font-family="Impact,Arial Narrow,sans-serif" font-weight="bold" font-size="46" text-anchor="middle" fill="white" stroke="black" stroke-width="5" paint-order="stroke fill">
      <text x="255" y="58">I FIXED UR TYPO</text>
      <text x="255" y="360">THAT’LL BE $2,000</text>
    </g>
  </svg>`);
  const logo = await exists(mascot)
    ? await sharp(mascot).resize(510,383).composite([{input:caption}]).png().toBuffer()
    : null;
  await renderOg(ogSvg({title: "Runner Horrors"}), path.join(out, "og", "home.png"), logo);

  for (const item of stories) {
    const dir = path.join(out, "stories", item.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "index.html"),
      assertHtml(await site.story(item, stories), `story(${item.slug})`),
    );
    await renderOg(
      ogSvg(item),
      path.join(out, "og", `${item.slug}.png`), logo,
    );
  }

  for (const route of tagPaths(stories)) {
    const dir = path.join(out, route);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "index.html"), assertHtml(site.archive(stories, route), route));
  }
  await writeFile(path.join(out, "sitemap.xml"), sitemapXml(stories));
  await writeFile(path.join(out, "rss.xml"), rssXml(stories));
  await writeFile(path.join(out, "robots.txt"), robotsTxt());
  return { stories, out };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { stories, out } = await build();
    console.log(`Built ${stories.length} stories into ${path.relative(process.cwd(), out) || out}`);
  } catch (err) {
    console.error(`Build failed: ${err.message}`);
    process.exit(1);
  }
}
