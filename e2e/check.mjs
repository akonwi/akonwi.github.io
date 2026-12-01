// Checks a `dope export` of the blog: files on disk, links, the feed, and a
// browser pass over the served pages. With BLOG_APP_URL, also checks the
// running app (`dope dev` or the built binary) for its trailing-slash
// redirects; without it those checks are skipped.
//
//   dope export                                   # writes dist/
//   python3 -m http.server 8255 -d dist &         # any static server
//   cd /path/with/playwright && bun /path/to/blog/e2e/check.mjs
//
// BLOG_DIST (default: ../dist next to this file) and BLOG_URL (default:
// http://127.0.0.1:8255) override the locations. Playwright is resolved from
// the current directory.
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = process.env.BLOG_DIST ?? join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const URL_BASE = process.env.BLOG_URL ?? "http://127.0.0.1:8255";
const APP_URL = process.env.BLOG_APP_URL;
const { chromium } = createRequire(join(process.cwd(), "noop.js"))("playwright");

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${!ok && detail ? `: ${detail}` : ""}`);
  if (!ok) failures++;
};

const SLUGS = [
  "css-precedence", "git-plus", "grunt-custom-tasks", "introducing-jest-into-a-react-project",
  "javascript-closure", "node-dot-js", "oenology", "oloo", "put-some-backbone-into-it",
  "rails-dot-dot-dot", "react-inline-styles", "skinny-reducers-fat-map-state-to-props",
  "typescript-", "why-im-leaving-rails", "you-dont-need-lodash",
];
const DRAFTS = ["paris"];
// Every tag of the published posts.
const TAGS = [
  "backbone.js", "coffeescript", "css", "dependencies", "grunt", "javascript", "life", "lodash",
  "node.js", "open-source", "paris", "rails", "react", "react.js", "redux.js", "ruby", "web",
];
// Every URL the old generator produced.
const BASELINE = [
  "/", "/about/", "/projects/", "/feed.xml", "/CNAME",
  "/css/mica.css", "/css/style.css", "/css/syntax.css",
  ...SLUGS.map((s) => `/blog/${s}/`),
];

// The file a static host serves for a URL path.
const fileFor = (path) => {
  const p = decodeURIComponent(path.split(/[?#]/)[0]);
  if (p.endsWith("/")) return join(DIST, p, "index.html");
  const direct = join(DIST, p);
  if (existsSync(direct) && statSync(direct).isFile()) return direct;
  return join(DIST, p, "index.html");
};
const read = (path) => readFileSync(fileFor(path), "utf8");
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const files = walk(DIST);
const htmlFiles = files.filter((f) => f.endsWith(".html"));

// ---- files ----

const missing = BASELINE.filter((p) => !existsSync(fileFor(p)));
check(`every baseline URL is exported (${BASELINE.length})`, missing.length === 0, missing.join(", "));
check("CNAME is akonwi.io", read("/CNAME").trim() === "akonwi.io");
check("404.html exists", existsSync(join(DIST, "404.html")));

// Exactly the baseline, 404.html, and the tag pages: no slashless
// duplicates (about.html), no dotted paths written as files (tags/node.js).
const expected = new Set([
  ...BASELINE.map(fileFor), join(DIST, "404.html"), join(DIST, "tags", "index.html"),
  ...TAGS.map((t) => join(DIST, "tags", t, "index.html")),
]);
const extra = files.filter((f) => !expected.has(f)).map((f) => f.slice(DIST.length));
const absent = [...expected].filter((f) => !files.includes(f)).map((f) => f.slice(DIST.length));
check(`the export is exactly the expected ${expected.size} files`, extra.length === 0 && absent.length === 0,
  `extra: ${extra.join(", ")}; missing: ${absent.join(", ")}`);
const notFound = readFileSync(join(DIST, "404.html"), "utf8");
check("404.html doesn't name a path", !/__dope_export_missing__|missing/.test(notFound));

const draftLeaks = files.filter((f) => DRAFTS.some((d) => f.includes(`/blog/${d}`)))
  .concat(htmlFiles.filter((f) => /\/blog\/paris|draft-badge/.test(readFileSync(f, "utf8"))));
check("no draft is exported or linked", draftLeaks.length === 0, draftLeaks.join(", "));

const analytics = htmlFiles.filter((f) => /google-analytics|_gaq/.test(readFileSync(f, "utf8")));
check("Google Analytics snippet is gone", analytics.length === 0, analytics.join(", "));

// ---- internal links ----

const broken = [];
for (const f of htmlFiles) {
  const html = readFileSync(f, "utf8");
  for (const [, link] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    if (!link.startsWith("/") || link.startsWith("//")) continue;
    if (!existsSync(fileFor(link))) broken.push(`${f.slice(DIST.length)} -> ${link}`);
  }
}
check("every internal link resolves", broken.length === 0, broken.slice(0, 10).join("; "));

// ---- tags ----

const tagLinks = new Set();
for (const slug of SLUGS) {
  for (const [, tag] of read(`/blog/${slug}/`).matchAll(/href="\/tags\/([^"/]+)\/"/g)) tagLinks.add(tag);
}
check("posts link their tags", tagLinks.size >= 15, [...tagLinks].join(","));
check("/tags/ lists every tag", [...tagLinks].every((t) => read("/tags/").includes(`href="/tags/${t}/"`)));
check("posts link exactly the known tags", JSON.stringify([...tagLinks].sort()) === JSON.stringify(TAGS), [...tagLinks].sort().join(","));

// ---- canonical links ----

// Pages link to directory URLs (/about/), never the slashless form that the
// host and the app redirect.
const slashless = [];
for (const f of htmlFiles) {
  for (const [, link] of readFileSync(f, "utf8").matchAll(/\shref="(\/[^"#?]*)"/g)) {
    if (link !== "/" && !link.endsWith("/") && !/\.[a-z]+$/.test(link.split("/").pop())) slashless.push(`${f.slice(DIST.length)} -> ${link}`);
    if (/^\/tags\/[^/]+$/.test(link)) slashless.push(`${f.slice(DIST.length)} -> ${link}`);
  }
}
check("internal links use the trailing slash", slashless.length === 0, slashless.slice(0, 10).join("; "));

// ---- markdown ----

const gitPlus = read("/blog/git-plus/");
check("gist embeds are script tags, not escaped text",
  (gitPlus.match(/<script src="https:\/\/gist\.github\.com\/akonwi\/[0-9a-f]+\.js"><\/script>/g) ?? []).length === 5 &&
  !gitPlus.includes("&lt;script"));
check("javaSCRIPT is bold", read("/blog/typescript-/").includes("java<strong>SCRIPT</strong>."));
check("the Jest warning is outside the quote",
  /another-file\.jsx<\/p>\s*<\/blockquote>\s*<p>Warning: Error running grunt-browserify/.test(read("/blog/introducing-jest-into-a-react-project/")));
const jsPosts = (read("/tags/javascript/").match(/class="post-row"/g) ?? []).length;
check("/tags/javascript/ lists its 9 posts", jsPosts === 9, String(jsPosts));
check("dotted tags are directories", existsSync(join(DIST, "tags", "node.js", "index.html")));

// ---- browser ----

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

// The feed, parsed as XML by the browser.
await page.goto(URL_BASE + "/");
const feed = await page.evaluate(async () => {
  const text = await (await fetch("/feed.xml")).text();
  const doc = new DOMParser().parseFromString(text, "application/xml");
  return {
    error: doc.querySelector("parsererror")?.textContent ?? null,
    root: doc.documentElement.nodeName,
    version: doc.documentElement.getAttribute("version"),
    title: doc.querySelector("channel > title")?.textContent,
    items: [...doc.querySelectorAll("item")].map((i) => Object.fromEntries(
      ["title", "link", "guid", "pubDate", "description"].map((k) => [k, i.querySelector(k)?.textContent ?? ""]))),
  };
});
check("feed.xml parses as XML", feed.error === null, feed.error ?? "");
check("feed is RSS 2.0", feed.root === "rss" && feed.version === "2.0" && feed.title === "akonwi");
const guids = feed.items.map((i) => i.guid.replace("https://akonwi.io/blog/", "")).sort();
check("feed items are the published posts", JSON.stringify(guids) === JSON.stringify([...SLUGS].sort()), guids.join(","));
// Links are canonical; guids keep the old feed's slashless URLs, so
// readers don't show old posts as new.
check("feed items are complete", feed.items.every((i) =>
  i.title && i.link === `${i.guid}/` && /^https:\/\/akonwi\.io\/blog\/[^/]+$/.test(i.guid) &&
  /^\d{2} [A-Z][a-z]{2} \d{4} 00:00:00 GMT$/.test(i.pubDate) && i.description));

// Home: styled, newest first, current nav.
await page.goto(URL_BASE + "/");
const rows = await page.locator(".post-row").count();
check("home lists 15 posts", rows === 15, String(rows));
check("home is newest first", (await page.locator(".post-title").first().textContent()) === "Skinny Reducers + Fat MapStateToProps");
check("css is applied", (await page.locator(".post-row a").first().evaluate((a) => getComputedStyle(a).display)) === "grid");
check("nav marks blog", (await page.locator("nav a[aria-current=page]").textContent()) === "blog");

// A post with code, a tag link, and back through the tag page.
await page.click("text=Custom Tasks In Grunt");
await page.waitForURL(/\/blog\/grunt-custom-tasks\/$/);
check("post renders code blocks", (await page.locator(".post-content pre code").count()) >= 1);
check("post date", (await page.locator(".post-header .meta").first().textContent()) === "Jan 13, 2017");
await page.click(".post-tags a:has-text('grunt')");
await page.waitForURL(/\/tags\/grunt\/$/);
check("tag page lists the post", (await page.locator(".post-title").allTextContents()).join() === "Custom Tasks In Grunt");

// Gist embeds survive in git-plus.
await page.goto(URL_BASE + "/blog/git-plus/");
check("git-plus keeps its 5 gist embeds", (await page.locator(".gist-embed script[src^='https://gist.github.com/']").count()) === 5);

// Pages from markdown.
await page.goto(URL_BASE + "/about/");
check("about page", (await page.locator("nav a[aria-current=page]").textContent()) === "about" &&
  (await page.locator(".post-content").textContent()).includes("Cartwheel"));
await page.goto(URL_BASE + "/projects/");
check("projects page", (await page.locator(".post-content li").count()) === 4);

// 404 page.
await page.goto(URL_BASE + "/404.html");
check("404 page renders in the layout", (await page.locator("h1").textContent()) === "Not found" &&
  (await page.locator(".site-header").count()) === 1);

// ---- the app: trailing-slash redirects ----

if (APP_URL) {
  for (const path of ["/about", "/projects", "/blog/oloo", "/tags", "/tags/node.js"]) {
    const res = await fetch(`${APP_URL}${path}?ref=x`, { redirect: "manual" });
    check(`app redirects ${path} to ${path}/ (308, query kept)`,
      res.status === 308 && res.headers.get("location") === `${path}/?ref=x`,
      `${res.status} ${res.headers.get("location")}`);
  }
  const page = await fetch(`${APP_URL}/about/`, { redirect: "manual" });
  check("app serves /about/", page.status === 200);
  const missing = await fetch(`${APP_URL}/blog/nope/`, { redirect: "manual" });
  check("app answers a missing post with the 404 page", missing.status === 404 &&
    (await missing.text()).includes("<h1>Not found</h1>"));
} else {
  console.log("SKIP app redirects (set BLOG_APP_URL to the running app)");
}

check("no page errors" + (errors.length ? ": " + errors.join("; ") : ""), errors.length === 0);
await browser.close();

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exitCode = failures ? 1 : 0;
