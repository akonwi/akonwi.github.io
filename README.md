# akonwi.io

An index of my software: Kit, Cubby, Surf and Vellum. Built with [dope](https://github.com/akonwi/dope) (Ard + Dram), styled with [Mica](https://akonwi.io/mica/), and exported to static files for GitHub Pages. dope is pinned by tag (v0.3.0) in `ard.toml`.

The design lives in Vellum (project `akonwi.io`, page `explorations/home`, direction A); `design/` is its export. The old blog posts are archived in the knowledge base (`blog` collection).

Needs Ard >= 0.49.1 and the `dope` CLI built from the same tag:

```sh
git clone --branch v0.3.0 https://github.com/akonwi/dope.git /tmp/dope && (cd /tmp/dope/cmd/dope && go build -o ~/.local/bin/dope .)
dope dev                  # http://localhost:3000, reloads on change
dope export               # static site in dist/
ard test site_test.ard    # unit tests
```

Products are listed in `products()` in `pages.ard`; each needs `public/icons/<slug>-light.png` and `-dark.png`. Styles are in `public/css/`.
See [AGENTS.md](AGENTS.md) for the layout and conventions.

Deploy: pushing to `master` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which builds the `dope` CLI from the tag in `ard.toml`, runs the tests, `dope export`s, and publishes `dist/` to GitHub Pages.

To bump dope, change its tag in `ard.toml` with `ard add github.com/akonwi/dope@vX.Y.Z` (and Dram/Ard if the release needs them) and rebuild your local CLI from that tag; CI follows `ard.toml`. See [AGENTS.md](AGENTS.md#commands).
