# AGENTS.md
Repository guidance for coding agents working in this project.

## Repository Snapshot
- Framework: **dope** (full-stack web framework for Ard, on the Dram HTTP framework), exported to static files with `dope export`.
- Purpose: personal blog at https://akonwi.io — posts, pages, tags, and RSS.
- Content source: Markdown in `posts/` and `pages/`, embedded into the app.
- Build output: `dist/` (from `dope export`, gitignored).
- Requires Ard >= 0.49.1, Go, and the `dope` CLI built from the dope tag in `ard.toml` (v0.3.0; the CLI and the library must be the same version).

## URLs
Every page is registered only at its canonical, trailing-slash form (`/about/`, `/blog/<slug>/`), the form a static host serves for `x/index.html`. Dram 308-redirects the slashless form (`/about?x=1` → `/about/?x=1`), as GitHub Pages does. Link only to the slash form.
- `/` — post index, newest first.
- `/blog/<slug>/` — posts; the slug is the filename after the date (`2014-7-27-typescript-.md` -> `typescript-`).
- `/about/`, `/projects/` — from `pages/about.md`, `pages/projects.md`.
- `/tags/` and `/tags/<tag>/` — one page per front matter category (lowercased, spaces as `-`).
- `/feed.xml` — RSS 2.0, published posts only. Item `<link>`s are canonical (`https://akonwi.io/blog/<slug>/`); `<guid>`s stay exactly as in the old feed, slashless (`https://akonwi.io/blog/<slug>`). Never change a guid: readers would show the post as new.
- `/404.html` — the not-found page (the app's not-found handler, exported by `dope export`). It must not show the request path: the export renders it once, for a made-up path.
- `/css/*`, `/CNAME` — from `public/`.
- Canonical URLs use `https://akonwi.io` and the trailing-slash form.

## Layout
- `main.ard` — entry point: registers routes, serves `public/`, sets the 404 handler, `dope::listen`.
- `pages.ard` — routes, the layout (head, nav with `aria-current`, footer), page components (dope/html), and the RSS feed.
- `content.ard` — embedded posts/pages, filename slug/date rules, front matter (its own parser: `key: value` lines and `- item` lists), excerpts, tags, drafts.
- `markup.ard` — Markdown rendering with goldmark through `ffi/markdown.go`: GFM, raw HTML kept (trusted: the content is the author's own).
- `ffi/markdown.go` — the goldmark converter (`goldmark.New` with `extension.GFM` and `html.WithUnsafe()`, which Ard can't call directly).
- `go.mod`, `go.sum` — pin goldmark. Commit both.
- `blog_test.ard` — Ard unit tests, including routes and redirects through `dram::App.handle`.
- `e2e/check.mjs` — checks an export: exactly the expected files, no drafts, feed, tags, 404, canonical internal links, gist embeds, plus a Playwright pass; with `BLOG_APP_URL`, the running app's redirects.
- `public/css/{mica,style,syntax}.css`, `public/CNAME` — static files, compiled into the binary.
- `gen/`, `.dope-entry.ard`, `ard-out/`, `akonwi_blog`, `dist/` — generated, never committed.

## Commands
```bash
BLOG_DRAFTS=1 dope dev --port 3000   # live-reloading dev server, drafts visible
dope dev                             # same, drafts hidden
dope export                          # static site into dist/ (fails on broken links)
ard test blog_test.ard               # unit tests
ard format --check .                 # formatting
python3 -m http.server 8000 -d dist  # serve the export, then:
BLOG_URL=http://127.0.0.1:8000 BLOG_APP_URL=http://127.0.0.1:3000 bun e2e/check.mjs
                                     # needs playwright resolvable from the cwd;
                                     # BLOG_APP_URL (optional) is a running `dope dev`
```
`package.json` has the same as `bun run dev|export|test|check|clean`.

Dependencies are Ard Git dependencies in `ard.toml`/`ard.lock`: dope pinned by **tag** (`v0.3.0`) and Dram at the commit that dope release pins (`3e0f4a1`). dope's repository is public; no git config is needed to fetch it.

Bumping dope (to `vX.Y.Z`):
1. Read the new release's `ard.toml` for its Dram commit and minimum Ard. If Dram changed, run `ard add github.com/akonwi/dram@<commit>` first (adding dope while Dram is locked at another commit fails with a dependency conflict).
2. `ard add github.com/akonwi/dope@vX.Y.Z`: changes the one `dope = { ..., tag = ... }` line in `ard.toml` and updates `ard.lock`. Then `ard deps verify`.
3. If the release needs a newer Ard, raise `ard = ">= ..."` in `ard.toml` and `ARD_VERSION` in `.github/workflows/deploy.yml`.
4. Rebuild your local `dope` CLI from the same tag (`git clone --branch vX.Y.Z https://github.com/akonwi/dope.git /tmp/dope && cd /tmp/dope/cmd/dope && go build -o ~/.local/bin/dope .`); dope refuses a library of another version. CI needs no change: it reads the tag from `ard.toml`. (`go install .../cmd/dope@vX.Y.Z` doesn't work: `cmd/dope/go.mod` has a `replace`.)

Go modules are in `go.mod`: goldmark (`go get github.com/yuin/goldmark@vX`, then `go mod download`). `ffi/markdown.go` imports it, so `go mod tidy` keeps it.

## Deploy
GitHub Pages (`build_type=workflow`, custom domain `akonwi.io` from `public/CNAME`). `.github/workflows/deploy.yml` runs on every push to `master` (or by hand):
1. reads the dope tag from `ard.toml`, clones dope at that tag, and sets up Go from its `cmd/dope/go.mod`;
2. installs Ard `ARD_VERSION` from the GitHub release and builds the `dope` CLI, checking it reports the same version;
3. `ard deps fetch` + `ard deps verify` (the Ard cache is keyed on `ard.lock`), `ard test blog_test.ard`;
4. `dope export . --out dist`, checks `dist/CNAME` matches `public/CNAME`, and uploads `dist/` to Pages.

Merging into `master` and pushing replaces the live site.

## Content
- Post filenames: `YYYY-M-D-slug.md` or `YYYY-MM-DD-slug.markdown`. Slug and fallback date come from the filename; keep the rules in `content.ard` stable (URLs depend on them).
- Front matter: `title`, `date` (`2013-08-14 21:33`, `2013-08-14`, or RFC 3339), `categories` as a YAML list (`- tag` lines), `published: false` for drafts.
- Drafts are shown only when `BLOG_DRAFTS` is set and the app isn't running under `dope export` (`dope::exporting()`), so they can never reach `dist/`.
- `pages/*.md` have no front matter.
- Markdown is CommonMark + GFM (goldmark). Raw HTML, block or inline, is rendered as written (gist embeds are `<div class="gist-embed"><script ...></script></div>` blocks).
- CommonMark rules to remember: `__x__` inside a word isn't bold (use `**`), and a line right after a `>` quote joins the quote unless a blank line separates them.

## Code Style
### Ard
- Run `ard format .` and `ard test blog_test.ard` after changes.
- Pages are functions returning `h::Html` (`use dope/html as h`); use `h::attr_if`, `h::when`, `h::each` instead of `match`/`if` inside lists.
- `{` in any string is interpolation; write a literal brace as `{{` or `}}` (e.g. the regex quantifier `{{0,3}}`).
- Use `match` for conditional values (no `if` expression in `let`); `not` binds to everything on its right, so write `(not a) and b`.
- Prefer direct Go standard-library imports (`use go:strings`) over FFI.
- Fallible functions return `T!Str` and use `try`.

### CSS
- `public/css/style.css` is plain CSS on top of mica (`mica.css`, updated with `bun run update-mica`). Keep light/dark via mica's `light-dark()` roles.
- Class names are kebab-case.

## Agent Workflow Expectations
- Make minimal, focused diffs; keep URLs stable.
- Verify with `ard test blog_test.ard`, `dope export`, and `e2e/check.mjs`.
- Do not commit generated output.
