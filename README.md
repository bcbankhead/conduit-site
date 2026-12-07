# conduit-site

The Conduit website: an [Astro](https://astro.build) static site. It builds without the conduit app repository.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Generates the theme CSS, then starts the Astro dev server. |
| `npm run build` | Generates the theme CSS, then builds the site into `dist/`. |
| `npm test` | Runs the vitest suite. |
| `npm run lint` | Runs ESLint (`@eslint/js` and `eslint-plugin-astro`, flat config in `eslint.config.js`). |
| `npm run typecheck` | Runs `tsc` over the typed pure modules listed in `tsconfig.json`. |
| `npm run sync` | Refreshes the conduit snapshot, below. |

Node is pinned by `.nvmrc` (and `engines`); CI and the deploy workflow read the same file.

## Build inputs

| Input | Source | Refreshed by |
|---|---|---|
| `themes/*.json` | Owned by this repo. `src/themeTokens.js` validates every theme against the token list, and `npm run theme` writes the generated `src/styles/theme.css` (git-ignored). | Editing the JSON. |
| `content/commands/*.md` | A committed snapshot of the allowlisted command files in a conduit checkout (`arc_system/config/commands/`). | `npm run sync -- --conduit <path to a conduit checkout>` |
| `content/changelog-source.json` | A committed snapshot of conduit's release tags and the commit subjects between them. | The same `npm run sync` command. |

Commit the snapshot after a sync. The build never reads the conduit repository.

## CI

`.github/workflows/ci.yml` runs on every pull request and every push to `main`: checkout, Node from `.nvmrc` with the npm cache, `npm ci`, lint, typecheck, test, then a build. The job is `CI / check`.

The build needs the repository secret `SITE_DENY_TERMS` (a deny list of terms that must never reach the public site). Under CI an unset value fails the build, by design (`scripts/publicText.mjs`). The deploy workflow (`deploy-website.yml`) needs the same secret.

**`main` is not protected.** This repository is private on a free GitHub plan, which offers neither branch protection nor rulesets. A red `CI / check` is visible on a pull request but does not block the merge. Making it a required check needs a public repository or a paid plan.
