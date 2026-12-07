# conduit-site

The Conduit website: a static Astro site, deployed to GitHub Pages on every push to `main`.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Astro dev server. |
| `npm run build` | Builds the site into `dist/`. |
| `npm run lint` | Runs ESLint (flat config in `eslint.config.js`). |

Node is pinned by `.nvmrc` (and `engines`); CI and the Pages workflow read the same file.

## Pages

- `src/pages/index.astro`: the home page.
- `src/pages/download.astro`: links to the Windows and macOS installers, which are GitHub Release assets on this repository. Upload each build as `Conduit-Setup.exe` or `Conduit.dmg` on the latest release.
- `src/pages/privacy.astro`, `terms.astro`, `404.astro`.
- `public/media/`: the screenshots.
- `src/components/`: `Thumb.astro`, a screenshot thumbnail that expands on hover or focus, and `Flow.astro`, a two-lane flow figure drawn from a data object.

## Deploy

`.github/workflows/pages.yml` builds the site and publishes it to GitHub Pages on every push to `main`, at `https://buildwithconduit.dev`. The custom domain is set by `public/CNAME`; `astro.config.mjs` sets `site` and the root `base`.

DNS: the domain’s nameservers are GoDaddy’s. The apex has the GitHub Pages `A` and `AAAA` records, and `www` is a `CNAME` to `bcbankhead.github.io`.

## CI

`.github/workflows/ci.yml` runs on every pull request and every push to `main`: checkout, Node from `.nvmrc` with the npm cache, `npm ci`, lint, then a build. The job is `CI / check`.
