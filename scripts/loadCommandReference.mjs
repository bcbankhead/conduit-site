// MUST: only COMMAND_ALLOWLIST paths are opened; the snapshot folder is never listed, so a stray file cannot reach the page.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { COMMAND_ALLOWLIST, buildCommandReference } from './commandReference.mjs'
import { denyTermsFromEnv } from './publicText.mjs'

/**
 * @param {string} dir  the command snapshot folder, content/commands
 * @param {Record<string, string | undefined>} env  where SITE_DENY_TERMS is read
 */
export function loadCommandReference(dir, env) {
  const { terms, warning } = denyTermsFromEnv(env)
  if (warning) console.warn(`[command reference] ${warning}`)
  const sources = COMMAND_ALLOWLIST.map((name) => {
    const file = join(dir, `${name}.md`)
    return { name, text: existsSync(file) ? readFileSync(file, 'utf8') : null }
  })
  return buildCommandReference(sources, terms)
}
