// INV: reads only the committed snapshot content/changelog-source.json; scripts/sync-conduit.mjs writes it.
import { readFileSync } from 'node:fs'
import { buildChangelog } from './changelog.mjs'
import { denyTermsFromEnv } from './publicText.mjs'

/**
 * @param {string} file  the changelog source snapshot
 * @param {Record<string, string | undefined>} env  where SITE_DENY_TERMS is read
 */
export function loadChangelog(file, env) {
  const { terms, warning } = denyTermsFromEnv(env)
  if (warning) console.warn(`[changelog] ${warning}`)
  const { tags, subjectsByTag } = /** @type {import('./sync-conduit.mjs').ChangelogSource} */ (JSON.parse(readFileSync(file, 'utf8')))
  const changelog = buildChangelog(tags, subjectsByTag, terms)
  if (changelog.omitted > 0) console.warn(`[changelog] ${changelog.omitted} commit subject(s) omitted for naming an internal id or a deny term`)
  return changelog
}
