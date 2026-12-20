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

// Social card in the site's look: warm near-black, ruled lines, red glow, mono amount.
// System fonts only. Sizes leave room for wider fallback fonts (DejaVu on Linux).
export function ogSvg({ amount, title, note }) {
  const W = 1200;
  const H = 630;
  const X = 80;
  const sans = "Helvetica Neue, Helvetica, Arial, Liberation Sans, DejaVu Sans, sans-serif";
  const mono = "SF Mono, Menlo, DejaVu Sans Mono, Liberation Mono, monospace";
  const red = "#ff5b3a";
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    `<title>Runner Horrors</title>`,
    `<defs><radialGradient id="g" cx="0.12" cy="0" r="0.75"><stop offset="0" stop-color="${red}" stop-opacity="0.2"/><stop offset="1" stop-color="${red}" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="${W}" height="${H}" fill="#0c0b0a"/>`,
    `<rect width="${W}" height="${H}" fill="url(#g)"/>`,
  ];
  for (let i = 0; i < 12; i++) {
    const y = 32 * (i + 1);
    parts.push(`<rect x="0" y="${y}" width="${W}" height="1" fill="#fff4e6" fill-opacity="${(0.09 * (1 - i / 12)).toFixed(3)}"/>`);
  }
  // brand
  parts.push(
    `<rect x="${X}" y="62" width="44" height="44" rx="13" fill="${red}" fill-opacity="0.12" stroke="${red}" stroke-opacity="0.45" stroke-width="1.5"/>`,
    `<circle cx="${X + 22}" cy="84" r="7.5" fill="${red}"/>`,
    `<text x="${X + 60}" y="95" font-family="${sans}" font-size="30" font-weight="600" fill="#f4efe8">runner<tspan fill="${red}" font-weight="700">horrors</tspan></text>`,
    `<text x="${W - X}" y="95" text-anchor="end" font-family="${sans}" font-size="24" fill="#a59d93">runnerhorrors.com</text>`,
  );
  let y = 190;
  if (amount) {
    const a = String(amount);
    const size = Math.min(132, Math.floor((W - 2 * X) / (a.length * 0.62)));
    y += size * 0.78;
    parts.push(
      `<text x="${X - 4}" y="${y}" font-family="${mono}" font-size="${size}" font-weight="700" letter-spacing="-3" fill="${red}">${escapeXml(a)}</text>`,
    );
    y += 58;
    if (note) {
      parts.push(`<text x="${X}" y="${y}" font-family="${sans}" font-size="26" fill="#a59d93">${escapeXml(note)}</text>`);
    }
    y += 76;
  } else {
    y += 60;
  }
  const titleSize = amount ? 50 : 68;
  const maxLines = amount ? 3 : 4;
  const lines = wrapText(title, amount ? 34 : 26, maxLines);
  const lead = Math.round(titleSize * 1.18);
  const room = Math.max(1, Math.floor((H - 70 - y) / lead) + 1);
  lines.slice(0, room).forEach((l, i) => {
    parts.push(
      `<text x="${X}" y="${y + i * lead}" font-family="${sans}" font-size="${titleSize}" font-weight="700" letter-spacing="-1" fill="#f4efe8">${escapeXml(l)}</text>`,
    );
  });
  parts.push(
    `<rect x="0" y="${H - 6}" width="${W}" height="6" fill="${red}"/>`,
    `</svg>`,
  );
  return parts.join("");
}

// Same floor sum as site.mjs: amounts are minimum reported charges.
function homeOg(stories) {
  const total = Math.floor(
    stories.reduce((n, s) => n + (Number(String(s.amount).replace(/[^0-9.]/g, "")) || 0), 0),
  );
  return ogSvg({
    amount: `$${total.toLocaleString("en-US")}+`,
    note: `Reported CI charges across ${stories.length} stories, before credits`,
    title: "The CI bill nobody saw coming.",
  });
}

export async function renderOg(svg, file) {
  await sharp(Buffer.from(svg)).png().toFile(file);
}

export function sitemapXml(stories) {
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: stories[0] && dateKey(stories[0].date) },
    ...stories.map((s) => ({ loc: `${SITE_URL}/stories/${s.slug}/`, lastmod: dateKey(s.date) })),
  ];
  const body = urls
    .map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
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
  await renderOg(homeOg(stories), path.join(out, "og", "home.png"));

  for (const item of stories) {
    const dir = path.join(out, "stories", item.slug);
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "index.html"),
      assertHtml(await site.story(item, stories), `story(${item.slug})`),
    );
    await renderOg(
      ogSvg({ ...item, note: "Reported charge before credits" }),
      path.join(out, "og", `${item.slug}.png`),
    );
  }

  await writeFile(path.join(out, "sitemap.xml"), sitemapXml(stories));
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
