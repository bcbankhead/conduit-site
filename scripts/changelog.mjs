// ARC-0973.5 — the changelog /changelog renders: one entry per release tag
// (`v<major>.<minor>.<patch>`, the scheme ARC-0973.2's release workflow
// pushes), each listing the subjects of the non-merge commits since the
// previous release. Commit history cannot be rewritten, so a subject that
// still names an internal ticket inline, or carries a deny term, is omitted
// rather than failing every later build; the output is still asserted public.
// Pure; loadChangelog.mjs reads git.
import { TICKET_ID, assertPublic, hasDenyTerm, stripTicketIds } from './publicText.mjs'
import { compareVersions, isReleaseVersion } from '../src/lib/latestRelease.js'

/** Subjects that say nothing to a reader, matched after ids are stripped. */
export const CHANGELOG_EXCLUDE = Object.freeze([/^Fix review findings$/i])

/**
 * A tag as read from git.
 * @typedef {{ name: string, date: string }} TagSource
 */

/**
 * One published release.
 * @typedef {{ tag: string, version: string, date: string, changes: string[] }} Release
 */

/**
 * @typedef {{ releases: Release[], omitted: number }} Changelog
 */

/**
 * The release tags among `tags`, oldest first: `v` plus a release version,
 * by latestRelease.js's rule and order. Any other tag is ignored.
 * @template {{ name: string }} T
 * @param {readonly T[]} tags
 * @returns {T[]}
 */
export function releaseTags(tags) {
  return tags
    .filter((tag) => tag.name.startsWith('v') && isReleaseVersion(tag.name.slice(1)))
    .sort((a, b) => compareVersions(a.name.slice(1), b.name.slice(1)))
}

/**
 * The changelog, newest release first; no release tags yields no releases.
 * @param {readonly TagSource[]} tags
 * @param {Readonly<Record<string, readonly string[]>>} subjectsByTag  non-merge commit subjects per tag
 * @param {readonly string[]} denyTerms
 * @returns {Changelog}
 */
export function buildChangelog(tags, subjectsByTag, denyTerms) {
  let omitted = 0
  const releases = releaseTags(tags).map((tag) => {
    /** @type {string[]} */
    const changes = []
    for (const subject of subjectsByTag[tag.name] ?? []) {
      const s = stripTicketIds(subject)
      if (s === '' || CHANGELOG_EXCLUDE.some((re) => re.test(s)) || changes.includes(s)) continue
      if (TICKET_ID.test(s) || hasDenyTerm(s, denyTerms)) {
        omitted++
        continue
      }
      changes.push(s)
    }
    const release = { tag: tag.name, version: tag.name.slice(1), date: tag.date, changes }
    assertPublic(changes.join('\n'), denyTerms, `Changelog ${tag.name}`)
    return release
  })
  return { releases: releases.reverse(), omitted }
}
