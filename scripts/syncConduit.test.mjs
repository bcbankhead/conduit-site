// WHY: the snapshot's git reads run against a real, throwaway repo, then the loader reads the snapshot back.
import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { loadChangelog } from './loadChangelog.mjs'
import { readChangelogSource, syncConduit } from './sync-conduit.mjs'
import { COMMAND_ALLOWLIST } from './commandReference.mjs'

/** @param {string} root @param {string[]} args */
const git = (root, args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args], {
    cwd: root,
    encoding: 'utf8',
  })

/** @param {string} root @param {string} subject */
function commit(root, subject) {
  // One file per commit, so the side branch merges without a conflict.
  const name = `${subject.replace(/\W+/g, '-')}.txt`
  writeFileSync(join(root, name), subject)
  git(root, ['add', name])
  git(root, ['commit', '-q', '-m', subject])
}

function repo() {
  const root = mkdtempSync(join(tmpdir(), 'changelog-'))
  git(root, ['init', '-q', '-b', 'main'])
  return root
}

/** @param {string} root a git repo, synced through a snapshot file and loaded back */
function viaSnapshot(root) {
  const file = join(mkdtempSync(join(tmpdir(), 'snap-')), 'changelog-source.json')
  writeFileSync(file, JSON.stringify(readChangelogSource(root)))
  return loadChangelog(file, {})
}

// WHY: each case spawns a dozen git processes, which exceed vitest's 5s default on a loaded Windows machine.
const GIT_TIMEOUT = { timeout: 30_000 }

describe('changelog snapshot', GIT_TIMEOUT, () => {
  it('has no releases in a repo with no tags', () => {
    const root = repo()
    commit(root, 'Initial')
    expect(viaSnapshot(root).releases).toEqual([])
  })

  it('lists each release from the previous tag, the first from the root, merges excluded', () => {
    const root = repo()
    commit(root, 'Start the project')
    commit(root, 'Add the first page (ARC-0001)')
    git(root, ['tag', 'v0.1.0'])
    git(root, ['checkout', '-q', '-b', 'side'])
    commit(root, 'Side work')
    git(root, ['checkout', '-q', 'main'])
    commit(root, 'Main work')
    git(root, ['merge', '-q', '--no-ff', '-m', 'Merge branch side', 'side'])
    git(root, ['tag', 'v0.2.0'])
    git(root, ['tag', 'not-a-release'])

    const { releases } = viaSnapshot(root)
    expect(releases.map((r) => r.tag)).toEqual(['v0.2.0', 'v0.1.0'])
    expect(releases[1].changes).toEqual(['Add the first page', 'Start the project'])
    expect([...releases[0].changes].sort()).toEqual(['Main work', 'Side work'])
    expect(releases[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('syncConduit', GIT_TIMEOUT, () => {
  it('copies only allowlisted command files and writes the changelog source', () => {
    const conduit = repo()
    commit(conduit, 'Initial')
    const cmds = join(conduit, 'arc_system', 'config', 'commands')
    mkdirSync(cmds, { recursive: true })
    for (const name of COMMAND_ALLOWLIST.slice(1)) writeFileSync(join(cmds, `${name}.md`), `**Summary:** Does ${name}.\n`)
    writeFileSync(join(cmds, 'arc-secret.md'), '**Summary:** Must not copy.\n')
    const out = mkdtempSync(join(tmpdir(), 'content-'))

    const r = syncConduit(conduit, out)
    const copied = readdirSync(join(out, 'commands'))
    expect(copied).not.toContain('arc-secret.md')
    expect(copied).toHaveLength(COMMAND_ALLOWLIST.length - 1)
    expect(r.missing).toEqual([COMMAND_ALLOWLIST[0]])
    expect(loadChangelog(join(out, 'changelog-source.json'), {}).releases).toEqual([])
  })
})
