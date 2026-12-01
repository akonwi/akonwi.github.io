# akonwi.io

My blog, built with [dope](https://github.com/akonwi/dope) (Ard + Dram) and exported to static files for GitHub Pages. dope is pinned by tag (v0.3.0) in `ard.toml`; Markdown is rendered with [goldmark](https://github.com/yuin/goldmark) (GFM, raw HTML kept), pinned in `go.mod`.

Needs Ard >= 0.49.1 and the `dope` CLI built from the same tag:

```sh
git clone --branch v0.3.0 https://github.com/akonwi/dope.git /tmp/dope && (cd /tmp/dope/cmd/dope && go build -o ~/.local/bin/dope .)
BLOG_DRAFTS=1 dope dev    # http://localhost:3000, reloads on change, shows drafts
dope export               # static site in dist/
ard test blog_test.ard    # unit tests
```

Posts are Markdown in `posts/` (`YYYY-M-D-slug.md`), pages in `pages/`, styles in `public/css/`.
Pages live at trailing-slash URLs (`/about/`, `/blog/<slug>/`); `/about` redirects there.
See [AGENTS.md](AGENTS.md) for the layout, URLs, and conventions.

Deploy: pushing to `master` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which builds the `dope` CLI from the tag in `ard.toml`, runs the tests, `dope export`s, and publishes `dist/` to GitHub Pages.

To bump dope, change its tag in `ard.toml` with `ard add github.com/akonwi/dope@vX.Y.Z` (and Dram/Ard if the release needs them) and rebuild your local CLI from that tag; CI follows `ard.toml`. See [AGENTS.md](AGENTS.md#commands).
