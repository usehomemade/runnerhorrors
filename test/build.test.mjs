import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { build, escapeXml, loadStories, ogSvg, validateStory, wrapText } from "../build.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const story = (over = {}) => ({
  title: "Matrix job ran 4,000 times",
  amount: "$12,400",
  tags: ["github-actions"],
  author: "Jane Doe",
  source: "Blog",
  url: "https://example.com/post",
  date: "2025-03-14",
  summary: "A short summary.",
  body: ["First paragraph.", "Second paragraph."],
  ...over,
});

const FAKE_SITE = `
export const archive = () => "<html>Tags</html>";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const home = (stories) => "<!doctype html><html><body>" + stories.map((s) => '<a href="/stories/' + s.slug + '/">' + esc(s.title) + "</a>").join("") + "</body></html>";
export const story = (item, stories) => "<!doctype html><html><body><h1>" + esc(item.title) + "</h1>" + item.body.map((p) => "<p>" + esc(p) + "</p>").join("") + "<span>" + stories.length + "</span></body></html>";
`;

async function fixture(stories, { publicFiles = { "styles.css": "body{}" } } = {}) {
  const root = await mkdtemp(path.join(tmpdir(), "rh-build-"));
  await mkdir(path.join(root, "stories"));
  for (const [name, data] of Object.entries(stories)) {
    const text = typeof data === "string" ? data : JSON.stringify(data);
    await writeFile(path.join(root, "stories", name), text);
  }
  await mkdir(path.join(root, "public", "img"), { recursive: true });
  for (const [name, text] of Object.entries(publicFiles)) {
    await writeFile(path.join(root, "public", name), text);
  }
  await writeFile(path.join(root, "public", "img", "logo.svg"), "<svg/>");
  await writeFile(path.join(root, "site.mjs"), FAKE_SITE);
  return root;
}

async function assertPng(file, width = 1200, height = 630) {
  const meta = await sharp(file).metadata();
  assert.equal(meta.format, "png", file);
  assert.equal(meta.width, width);
  assert.equal(meta.height, height);
}

test("builds pages, sitemap, robots, og images and copies public/", async (t) => {
  const root = await fixture({
    "old-one.json": story({ title: "Old", date: "2023-01" }),
    "new-one.json": story({ title: "New <b>&</b>", date: "2025-06-02" }),
    "mid-one.json": story({ title: "Mid", date: "2024-11-30" }),
  });
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = path.join(root, "dist");
  const { stories } = await build({ root, out });

  assert.deepEqual(stories.map((s) => s.slug), ["new-one", "mid-one", "old-one"]);

  const home = await readFile(path.join(out, "index.html"), "utf8");
  assert.match(home, /^<!doctype html>/i);
  assert.ok(home.indexOf("new-one") < home.indexOf("mid-one"));
  assert.ok(home.indexOf("mid-one") < home.indexOf("old-one"));

  for (const s of stories) {
    const html = await readFile(path.join(out, "stories", s.slug, "index.html"), "utf8");
    assert.match(html, /<h1>/);
    await assertPng(path.join(out, "og", `${s.slug}.png`));
  }
  await assertPng(path.join(out, "og", "home.png"));

  assert.equal(await readFile(path.join(out, "styles.css"), "utf8"), "body{}");
  assert.ok(existsSync(path.join(out, "img", "logo.svg")));

  const sitemap = await readFile(path.join(out, "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/runnerhorrors\.com\/<\/loc>/);
  for (const s of stories) {
    assert.ok(sitemap.includes(`<loc>https://runnerhorrors.com/stories/${s.slug}/</loc>`));
  }
  const feed = await readFile(path.join(out, "rss.xml"), "utf8");
  assert.equal(feed.match(/<item>/g).length, stories.length);
  for (const story of stories) assert.ok(feed.includes(`<link>https://runnerhorrors.com/stories/${story.slug}/</link>`));

  const robots = await readFile(path.join(out, "robots.txt"), "utf8");
  assert.match(robots, /Sitemap: https:\/\/runnerhorrors\.com\/sitemap\.xml/);
});

test("rebuild removes stale output", async (t) => {
  const root = await fixture({ "a-story.json": story() });
  t.after(() => rm(root, { recursive: true, force: true }));
  const out = path.join(root, "dist");
  await mkdir(path.join(out, "stories", "gone"), { recursive: true });
  await writeFile(path.join(out, "stories", "gone", "index.html"), "x");
  await build({ root, out });
  assert.deepEqual(await readdir(path.join(out, "stories")), ["a-story"]);
});

test("validation rejects bad stories", async () => {
  const bad = [
    [{ title: "" }, /"title"/],
    [{ tags: ["../"] }, /"tags"/],
    [{ amount: 5 }, /"amount"/],
    [{ body: [] }, /"body"/],
    [{ body: ["ok", ""] }, /"body"/],
    [{ body: "text" }, /"body"/],
    [{ date: "2025/01/01" }, /"date"/],
    [{ date: "2025-02-30" }, /calendar/],
    [{ date: "2025-13" }, /"date"/],
    [{ url: "http://example.com" }, /HTTPS/],
    [{ url: "not a url" }, /HTTPS/],
  ];
  for (const [over, re] of bad) {
    assert.throws(() => validateStory(story(over), "x.json"), re, JSON.stringify(over));
  }
  const missing = story();
  delete missing.summary;
  assert.throws(() => validateStory(missing, "x.json"), /"summary"/);
  assert.doesNotThrow(() => validateStory(story({ date: "2024-02" }), "x.json"));
});

test("loadStories rejects non-kebab filenames and invalid JSON", async (t) => {
  const a = await fixture({ "Bad_Name.json": story() });
  const b = await fixture({ "broken.json": "{nope" });
  t.after(() => Promise.all([a, b].map((r) => rm(r, { recursive: true, force: true }))));
  await assert.rejects(loadStories(path.join(a, "stories")), /kebab-case/);
  await assert.rejects(loadStories(path.join(b, "stories")), /invalid JSON/);
});

test("og svg escapes text and includes branding", async () => {
  const svg = ogSvg({ amount: `$1<2>&"'`, title: "A <script> & B" });
  assert.ok(svg.includes("$1&lt;2&gt;&amp;&quot;&apos;"));
  assert.ok(svg.includes("A &lt;script&gt; &amp; B"));
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("Runner Horrors"));
  assert.equal(escapeXml("<&>"), "&lt;&amp;&gt;");
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  assert.ok(png.length > 1000);
});

test("wrapText caps lines with an ellipsis", () => {
  const lines = wrapText("one two three four five six seven eight nine ten", 10, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith("…"));
  assert.ok(lines.every((l) => l.length <= 11));
});

const hasReal =
  existsSync(path.join(ROOT, "site.mjs")) &&
  existsSync(path.join(ROOT, "stories")) &&
  (await readdir(path.join(ROOT, "stories"))).some((f) => f.endsWith(".json"));
test("real site builds (npm run build output)", { skip: !hasReal && "site.mjs or stories/*.json not present yet" }, async (t) => {
  const out = await mkdtemp(path.join(tmpdir(), "rh-real-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const { stories } = await build({ root: ROOT, out });
  assert.ok(stories.length > 0, "expected at least one story");
  const home = await readFile(path.join(out, "index.html"), "utf8");
  assert.match(home, /<html/i);
  for (const s of stories) {
    const html = await readFile(path.join(out, "stories", s.slug, "index.html"), "utf8");
    assert.match(html, /<html/i);
    assert.ok(home.includes(`/stories/${s.slug}/`), `home links to ${s.slug}`);
    await assertPng(path.join(out, "og", `${s.slug}.png`));
  }
  await assertPng(path.join(out, "og", "home.png"));
  assert.ok(existsSync(path.join(out, "sitemap.xml")));
  assert.ok(existsSync(path.join(out, "robots.txt")));
});

test("every page links to the feed and credits its source", async (t) => {
  const out = await mkdtemp(path.join(tmpdir(), "runner-pages-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const { stories } = await build({ root: ROOT, out });
  const index = await readFile(path.join(out, "index.html"), "utf8");
  assert.ok(index.includes('href="https://homemade.dev"'));
  for (const story of stories) {
    const page = await readFile(path.join(out, "stories", story.slug, "index.html"), "utf8");
    for (const html of [index, page]) {
      assert.ok(html.includes('type="application/rss+xml"'));
      assert.ok(html.includes(escapeXml(story.url)));
      assert.ok(html.includes('TL;DR'));
      assert.equal(html.includes('href="https://serverlesshorrors.com/"'), html === index);
      JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    }
    const screenshot = "/sources/" + story.slug + ".png";
    assert.equal(page.includes('src="' + screenshot + '"'), existsSync(path.join(out, screenshot)));
  }
});

test("external links and RSS open separately, internal navigation stays in the tab", async (t) => {
  const out = await mkdtemp(path.join(tmpdir(), "runner-links-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const { stories } = await build({ root: ROOT, out });
  for (const file of ["index.html", "404.html", ...stories.map(s => `stories/${s.slug}/index.html`)]) {
    const html = await readFile(path.join(out, file), "utf8");
    for (const [tag, href] of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)) {
      const separate = /^https?:/.test(href) || href === "/rss.xml";
      assert.equal(tag.includes('target="_blank"'), separate, file + " " + href);
      if (separate) assert.match(tag, /rel="noopener"/);
    }
  }
});

test("every tag archive is linked, canonical, filtered and in the sitemap", async (t) => {
  const out = await mkdtemp(path.join(tmpdir(), "runner-tags-"));
  t.after(() => rm(out, { recursive: true, force: true }));
  const { stories } = await build({ root: ROOT, out });
  const read = file => readFile(path.join(out, file), "utf8");
  const sitemap = await read("sitemap.xml");
  const index = await read("tags/index.html");
  assert.ok((await read("index.html")).includes('href="/tags/"'));
  assert.ok(sitemap.includes("<loc>https://runnerhorrors.com/tags/</loc>"));
  for (const tag of new Set(stories.flatMap(s => s.tags))) {
    const route = `/tags/${tag}/`;
    const html = await read(route + "index.html");
    assert.ok(index.includes(`href="${route}"`));
    assert.ok(sitemap.includes(`<loc>https://runnerhorrors.com${route}</loc>`));
    assert.ok(html.includes(`rel="canonical" href="https://runnerhorrors.com${route}"`));
    for (const s of stories) {
      const story = `/stories/${s.slug}/`;
      assert.equal(html.includes(`href="${story}"`), s.tags.includes(tag));
      assert.equal((await read(story + "index.html")).includes(`href="${route}"`), s.tags.includes(tag));
    }
  }
});
