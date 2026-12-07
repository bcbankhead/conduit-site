// SIDE: writes content/commands/*.md and content/changelog-source.json from a conduit checkout; the output is committed.
// WHY: the site builds without the conduit repo, so its command summaries and release history arrive as a snapshot.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { COMMAND_ALLOWLIST } from './commandReference.mjs'
import { releaseTags } from './changelog.mjs'

/**
 * @typedef {{ tags: { name: string, date: string }[], subjectsByTag: Record<string, string[]> }} ChangelogSource
 */

/**
 * Release tags and the non-merge commit subjects since the previous release tag, read from git.
 * @param {string} root a git checkout
 * @returns {ChangelogSource}
 */
export function readChangelogSource(root) {
  /** @param {string[]} args */
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

  const tags = git(['for-each-ref', '--format=%(refname:short)%09%(creatordate:short)', 'refs/tags'])
    .split('\n')
    .filter((l) => l !== '')
    .map((l) => {
      const [name, date] = l.split('\t')
      return { name, date }
    })

  /** @type {Record<string, string[]>} */
  const subjectsByTag = {}
  let prev = null
  for (const tag of releaseTags(tags)) {
    // WHY: the first release spans history from the root commit.
    const range = prev ? `${prev}..${tag.name}` : tag.name
    subjectsByTag[tag.name] = git(['log', '--no-merges', '--format=%s', range]).split('\n').filter((s) => s !== '')
    prev = tag.name
  }
  return { tags, subjectsByTag }
}

/**
 * Copies each allowlisted command file and writes the changelog source.
 * MUST: only COMMAND_ALLOWLIST names are opened; the conduit commands folder is never listed.
 * @param {string} conduit the conduit checkout root
 * @param {string} out the site's content/ directory
 * @returns {{ commands: number, missing: string[], releases: number }}
 */
export function syncConduit(conduit, out) {
  const src = join(conduit, 'arc_system', 'config', 'commands')
  const dest = join(out, 'commands')
  rmSync(dest, { recursive: true, force: true })
  mkdirSync(dest, { recursive: true })
  /** @type {string[]} */
  const missing = []
  for (const name of COMMAND_ALLOWLIST) {
    const file = join(src, `${name}.md`)
    if (existsSync(file)) copyFileSync(file, join(dest, `${name}.md`))
    else missing.push(name)
  }
  const source = readChangelogSource(conduit)
  writeFileSync(join(out, 'changelog-source.json'), `${JSON.stringify(source, null, 2)}\n`)
  return { commands: COMMAND_ALLOWLIST.length - missing.length, missing, releases: Object.keys(source.subjectsByTag).length }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const i = process.argv.indexOf('--conduit')
  const conduit = i > 0 ? process.argv[i + 1] : undefined
  if (!conduit) {
    console.error('usage: node scripts/sync-conduit.mjs --conduit <path to a conduit checkout>')
    process.exit(2)
  }
  const out = fileURLToPath(new URL('../content', import.meta.url))
  const r = syncConduit(resolve(conduit), out)
  console.log(`[sync-conduit] ${r.commands} command file(s), ${r.releases} release(s) written to ${out}`)
  if (r.missing.length > 0) console.warn(`[sync-conduit] missing allowlisted command(s): ${r.missing.join(', ')}`)
}
