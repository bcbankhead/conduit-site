// ARC-0973.1 — static output, served from S3 behind CloudFront. Every page
// builds to <route>/index.html; the CloudFront Function in
// infra/cloudformation/site.yml rewrites /x and /x/ to /x/index.html.
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://buildwithconduit.dev',
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
})
