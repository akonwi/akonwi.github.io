# akonwi.io

My blog, built with [dope](https://github.com/akonwi/dope) (Ard + Dram) and exported to static files for GitHub Pages.

```sh
BLOG_DRAFTS=1 dope dev    # http://localhost:3000, reloads on change, shows drafts
dope export               # static site in dist/
ard test blog_test.ard    # unit tests
```

Posts are Markdown in `posts/` (`YYYY-M-D-slug.md`), pages in `pages/`, styles in `public/css/`.
See [AGENTS.md](AGENTS.md) for the layout, URLs, and conventions.

Deploy: `.github/workflows/deploy.yml` hasn't been moved to dope yet (dope is private, so CI can't fetch it).
