// Static output for GitHub Pages. Until a custom domain is attached, the project
// is served at bcbankhead.github.io/conduit-site, so `base` carries that path.
// When buildwithconduit.dev is attached, set site to it and base to '/'.
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://bcbankhead.github.io',
  base: '/conduit-site',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
})
