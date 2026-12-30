# AGENTS.md
Repository guidance for coding agents working in this project.

## Repository Snapshot
- Framework: **dope** (full-stack web framework for Ard, on the Dram HTTP framework), exported to static files with `dope export`.
- Purpose: https://akonwi.io, an index of Akonwi's software (Kit, Cubby, Surf, Vellum). There is no blog: the old posts are archived in the knowledge base (`blog` collection), and their URLs now 404.
- Design: **Mica** (`public/css/mica.css`). The page is designed in Vellum: project `akonwi.io`, page `explorations/home`, direction "A · Index"; `design/` is its export (`vellum export akonwi.io design`). Change the board first for visible changes, then compare the export with it.
- Build output: `dist/` (from `dope export`, gitignored).
- Requires Ard >= 0.49.1, Go, and the `dope` CLI built from the dope tag in `ard.toml` (v0.3.0; the CLI and the library must be the same version).

## URLs
- `/` — the index.
- `/404.html` — the not-found page (the app's not-found handler, exported by `dope export`), served for every other path, including the retired `/blog/…`, `/about/`, `/projects/`, `/tags/…` and `/feed.xml`. It must not show the request path: the export renders it once, for a made-up path.
- `/css/*`, `/icons/*`, `/CNAME` — from `public/`. Pages link stylesheets through `pages::asset`, which adds `?v=<crc32 of the file>` so a deploy reaches browsers that cached the last version (GitHub Pages sends `max-age=14400`). Link any new CSS or JS the same way.
- Canonical URLs use `https://akonwi.io`.

## Layout
- `main.ard` — entry point: registers routes, serves `public/`, sets the 404 handler, `dope::listen`.
- `pages.ard` — the product data (`products()`), routes, the layout (mast: wordmark, GitHub link, tagline), the index and the 404 page (dope/html).
- `site_test.ard` — Ard unit tests, including routes through `dram::App.handle`.
- `e2e/check.mjs` — checks an export: exactly the expected files, internal links, no blog/feed/analytics, the 404, and a Playwright pass in light and dark (product order, appearance-matched icons).
- `public/css/{mica,style}.css`, `public/icons/<slug>-{light,dark}.png` (132px app icons, switched with `<picture>` + `prefers-color-scheme`), `public/CNAME` — static files, compiled into the binary.
- `design/` — the Vellum export. Don't edit by hand.
- `gen/`, `.dope-entry.ard`, `ard-out/`, `akonwi_blog`, `dist/` — generated, never committed.

## Adding or changing a product
1. Change the Vellum board (`explorations/home`) and get it approved.
2. Edit `products()` in `pages.ard` (slug, name, copy, links) and add `public/icons/<slug>-light.png` and `-dark.png`.
3. `ard test site_test.ard`, `dope export`, `e2e/check.mjs` (update its `PRODUCTS`), then compare the export with the board in both themes.

## Commands
```bash
dope dev --port 3000                 # live-reloading dev server
dope export                          # static site into dist/ (fails on broken links)
ard test site_test.ard               # unit tests
ard format --check .                 # formatting
python3 -m http.server 8000 -d dist  # serve the export, then:
BLOG_URL=http://127.0.0.1:8000 bun e2e/check.mjs
                                     # needs playwright resolvable from the cwd
```
`package.json` has the same as `bun run dev|export|test|check|clean`.

Dependencies are Ard Git dependencies in `ard.toml`/`ard.lock`: dope pinned by **tag** (`v0.3.0`) and Dram at the commit that dope release pins (`3e0f4a1`). dope's repository is public; no git config is needed to fetch it.

Bumping dope (to `vX.Y.Z`):
1. Read the new release's `ard.toml` for its Dram commit and minimum Ard. If Dram changed, run `ard add github.com/akonwi/dram@<commit>` first (adding dope while Dram is locked at another commit fails with a dependency conflict).
2. `ard add github.com/akonwi/dope@vX.Y.Z`: changes the one `dope = { ..., tag = ... }` line in `ard.toml` and updates `ard.lock`. Then `ard deps verify`.
3. If the release needs a newer Ard, raise `ard = ">= ..."` in `ard.toml` and `ARD_VERSION` in `.github/workflows/deploy.yml`.
4. Rebuild your local `dope` CLI from the same tag (`git clone --branch vX.Y.Z https://github.com/akonwi/dope.git /tmp/dope && cd /tmp/dope/cmd/dope && go build -o ~/.local/bin/dope .`); dope refuses a library of another version. CI needs no change: it reads the tag from `ard.toml`. (`go install .../cmd/dope@vX.Y.Z` doesn't work: `cmd/dope/go.mod` has a `replace`.)


## Deploy
GitHub Pages (`build_type=workflow`, custom domain `akonwi.io` from `public/CNAME`). `.github/workflows/deploy.yml` runs on every push to `master` (or by hand):
1. reads the dope tag from `ard.toml`, clones dope at that tag, and sets up Go from its `cmd/dope/go.mod`;
2. installs Ard `ARD_VERSION` from the GitHub release and builds the `dope` CLI, checking it reports the same version;
3. `ard deps fetch` + `ard deps verify` (the Ard cache is keyed on `ard.lock`), `ard test site_test.ard`;
4. `dope export . --out dist`, checks `dist/CNAME` matches `public/CNAME`, and uploads `dist/` to Pages.

Merging into `master` and pushing replaces the live site.

## Code Style
### Ard
- Run `ard format .` and `ard test site_test.ard` after changes.
- Pages are functions returning `h::Html` (`use dope/html as h`); use `h::attr_if`, `h::when`, `h::each` instead of `match`/`if` inside lists.
- `{` in any string is interpolation; write a literal brace as `{{` or `}}` (e.g. the regex quantifier `{{0,3}}`).
- Use `match` for conditional values (no `if` expression in `let`); `not` binds to everything on its right, so write `(not a) and b`.
- Prefer direct Go standard-library imports (`use go:strings`) over FFI.
- Fallible functions return `T!Str` and use `try`.

### CSS
- `public/css/style.css` is plain CSS on top of mica (`mica.css`, updated with `bun run update-mica`). Keep light/dark via mica's `light-dark()` roles.
- Class names are kebab-case.

## Agent Workflow Expectations
- Make minimal, focused diffs.
- Verify with `ard test site_test.ard`, `dope export`, and `e2e/check.mjs`.
- Do not commit generated output.
