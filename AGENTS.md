# AGENTS.md
Repository guidance for coding agents working in this project.

## Repository Snapshot
- Framework: **dope** (full-stack web framework for Ard, on the Dram HTTP framework), exported to static files with `dope export`.
- Purpose: personal blog at https://akonwi.io — posts, pages, tags, and RSS.
- Content source: Markdown in `posts/` and `pages/`, embedded into the app.
- Build output: `dist/` (from `dope export`, gitignored).
- Requires Ard >= 0.49.0, Go, and the `dope` CLI v0.2.0 (the CLI and the dope library must be the same version).

## URLs
- `/` — post index, newest first.
- `/blog/<slug>/` — posts; the slug is the filename after the date (`2014-7-27-typescript-.md` -> `typescript-`).
- `/about/`, `/projects/` — from `pages/about.md`, `pages/projects.md`.
- `/tags/` and `/tags/<tag>/` — one page per front matter category (lowercased, spaces as `-`).
- `/feed.xml` — RSS 2.0, published posts only. Item links/guids stay slashless (`https://akonwi.io/blog/<slug>`) so readers don't see old items as new.
- `/404.html` — the not-found page (the app's not-found handler, exported by `dope export`).
- `/css/*`, `/CNAME` — from `public/`.
- Canonical URLs use `https://akonwi.io` and the trailing-slash form.

## Layout
- `main.ard` — entry point: registers routes, serves `public/`, sets the 404 handler, `dope::listen`.
- `pages.ard` — routes, the layout (head, nav with `aria-current`, footer), page components (dope/html), and the RSS feed.
- `content.ard` — embedded posts/pages, filename slug/date rules, front matter (title, date, `categories` list, `published`), excerpts, tags, drafts.
- `markup.ard` — Markdown rendering via `dope/markdown` (goldmark), keeping top-level raw HTML blocks such as gist embeds.
- `blog_test.ard` — Ard unit tests.
- `e2e/check.mjs` — checks an export: baseline URLs, no drafts, feed, tags, 404, internal links, plus a Playwright pass.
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
BLOG_URL=http://127.0.0.1:8000 bun e2e/check.mjs   # needs playwright resolvable from the cwd
```
`package.json` has the same as `bun run dev|export|test|check|clean`.

Dependencies are Ard Git dependencies in `ard.toml`/`ard.lock`: dope `v0.2.0` and Dram at the commit dope pins (`9354b7f`). Update them together (`ard add github.com/akonwi/dope@vX.Y.Z`, then Dram at that release's pinned commit), along with the `dope` CLI.

## Deploy
`.github/workflows/deploy.yml` still runs the old `ard run site.ard` generator and is **pending**: dope's repository is private, so CI can't fetch it yet. Until it's updated, the workflow will fail on `master` with this branch merged. The intended pipeline is: install Ard + the dope CLI, `dope export`, upload `dist/` to Pages.

## Content
- Post filenames: `YYYY-M-D-slug.md` or `YYYY-MM-DD-slug.markdown`. Slug and fallback date come from the filename; keep the rules in `content.ard` stable (URLs depend on them).
- Front matter: `title`, `date` (`2013-08-14 21:33`, `2013-08-14`, or RFC 3339), `categories` as a YAML list (`- tag` lines), `published: false` for drafts.
- Drafts are shown only when `BLOG_DRAFTS` is set and the app isn't running under `dope export` (`dope::exporting()`), so they can never reach `dist/`.
- `pages/*.md` have no front matter.
- Raw HTML in Markdown: dope's renderer drops it; `markup.ard` passes top-level HTML blocks (a line starting with `<div`, `<script`, ... up to a blank line, outside code fences) through unchanged. Inline HTML inside a paragraph is still dropped.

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
