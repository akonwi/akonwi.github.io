// Checks a `dope export` of akonwi.io: the files on disk, then a browser pass
// over the served page in light and dark.
//
//   dope export                                   # writes dist/
//   python3 -m http.server 8255 -d dist &         # any static server
//   cd /path/with/playwright && bun /path/to/site/e2e/check.mjs
//
// BLOG_DIST (default: ../dist next to this file) and BLOG_URL (default:
// http://127.0.0.1:8255) override the locations. Playwright is resolved from
// the current directory.
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = process.env.BLOG_DIST ?? join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const URL_BASE = process.env.BLOG_URL ?? "http://127.0.0.1:8255";
const { chromium } = createRequire(join(process.cwd(), "noop.js"))("playwright");

let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${!ok && detail ? `: ${detail}` : ""}`);
  if (!ok) failures++;
};

const PRODUCTS = ["Kit", "Cubby", "Surf", "Vellum"];

// ---- files ----

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const files = walk(DIST).map((f) => f.slice(DIST.length)).sort();
const expected = [
  "/404.html", "/CNAME", "/css/mica.css", "/css/style.css", "/index.html",
  ...PRODUCTS.flatMap((p) => [`/icons/${p.toLowerCase()}-dark.png`, `/icons/${p.toLowerCase()}-light.png`]),
].sort();
check(`the export is exactly the expected ${expected.length} files`, JSON.stringify(files) === JSON.stringify(expected),
  `got ${files.join(", ")}`);
check("CNAME is akonwi.io", readFileSync(join(DIST, "CNAME"), "utf8").trim() === "akonwi.io");

const html = readFileSync(join(DIST, "index.html"), "utf8");
const broken = [...html.matchAll(/\s(?:href|src|srcset)="(\/[^"]*)"/g)]
  .map(([, link]) => link).filter((link) => link !== "/" && !existsSync(join(DIST, link.split(/[?#]/)[0])));
check("every internal link resolves", broken.length === 0, broken.join(", "));
check("no blog, feed or analytics", !/\/blog\/|feed\.xml|google-analytics|_gaq/.test(html));
check("stylesheets are fingerprinted", /href="\/css\/mica\.css\?v=[0-9a-f]{8}"/.test(html) && /href="\/css\/style\.css\?v=[0-9a-f]{8}"/.test(html));
const notFound = readFileSync(join(DIST, "404.html"), "utf8");
check("404.html doesn't name a path", !/__dope_export_missing__|missing__/.test(notFound));

// ---- browser ----

const browser = await chromium.launch();
for (const colorScheme of ["light", "dark"]) {
  const page = await browser.newPage({ colorScheme, viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL_BASE + "/");

  const titles = await page.locator(".entry-title").allTextContents();
  check(`${colorScheme}: products in order`, JSON.stringify(titles) === JSON.stringify(PRODUCTS), titles.join(","));
  const icons = await page.locator(".entry-mark").evaluateAll((imgs) =>
    imgs.map((img) => ({ src: new URL(img.currentSrc).pathname, loaded: img.complete && img.naturalWidth > 0 })));
  check(`${colorScheme}: icons follow the appearance`,
    icons.every((i, n) => i.loaded && i.src === `/icons/${PRODUCTS[n].toLowerCase()}-${colorScheme}.png`),
    JSON.stringify(icons));
  check(`${colorScheme}: mica is applied`,
    (await page.locator(".index").evaluate((ul) => getComputedStyle(ul).listStyleType)) === "none");
  check(`${colorScheme}: no script errors`, errors.length === 0, errors.join("; "));
  await page.close();
}

const page = await browser.newPage();
await page.goto(URL_BASE + "/404.html");
check("404 page renders in the layout", (await page.locator(".wordmark").count()) === 1 &&
  (await page.locator(".missing a[href='/']").count()) === 1);
await browser.close();

console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
