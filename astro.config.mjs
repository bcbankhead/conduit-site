// Static output for GitHub Pages, served from the custom domain at the root.
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://buildwithconduit.dev',
  base: '/',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  // The download page is now the home page's final section; the old address keeps working.
  redirects: { '/download': '/#download' },
})
