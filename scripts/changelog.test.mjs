// ARC-0973.5 — the changelog's pure transform over fixture tags.
import { describe, expect, it } from 'vitest'
import { buildChangelog, releaseTags } from './changelog.mjs'

const tags = [
  { name: 'v0.2.0', date: '2026-12-01' },
  { name: 'nightly', date: '2026-12-02' },
  { name: 'v0.10.0', date: '2027-01-05' },
  { name: 'v0.9.1', date: '2026-12-20' },
  { name: 'v1.0', date: '2027-01-06' },
]

describe('buildChangelog (ARC-0973.5)', () => {
  it('keeps only v<semver> tags, newest first by semver', () => {
    expect(releaseTags(tags).map((t) => t.name)).toEqual(['v0.2.0', 'v0.9.1', 'v0.10.0'])
    const { releases } = buildChangelog(tags, {}, [])
    expect(releases.map((r) => [r.version, r.date])).toEqual([
      ['0.10.0', '2027-01-05'],
      ['0.9.1', '2026-12-20'],
      ['0.2.0', '2026-12-01'],
    ])
  })

  it('strips ids, drops excluded and duplicate subjects', () => {
    const { releases } = buildChangelog(
      [{ name: 'v1.0.0', date: '2027-01-01' }],
      { 'v1.0.0': ['Add the download page (ARC-0973.2)', 'Fix review findings (ARC-0973.2)', 'Add the download page', 'Fix review findings'] },
      [],
    )
    expect(releases[0].changes).toEqual(['Add the download page'])
  })

  it('omits subjects naming an id inline or carrying a deny term, and counts them', () => {
    const { releases, omitted } = buildChangelog(
      [{ name: 'v1.0.0', date: '2027-01-01' }],
      { 'v1.0.0': ['Keep ARC-0461 semantics', 'Ported from Acme', 'Ship it'] },
      ['acme'],
    )
    expect(releases[0].changes).toEqual(['Ship it'])
    expect(omitted).toBe(2)
  })

  it('has no releases when there are no release tags', () => {
    expect(buildChangelog([], {}, [])).toEqual({ releases: [], omitted: 0 })
    expect(buildChangelog([{ name: 'nightly', date: '2027-01-01' }], {}, []).releases).toEqual([])
  })

  it('no id-shaped token survives into any published change', () => {
    const { releases } = buildChangelog(
      [{ name: 'v1.0.0', date: '2027-01-01' }],
      {
        'v1.0.0': [
          'A (ARC-1)',
          'B (PX-4027.2)',
          'C, see PX-4027',
          'pre-ARC-1140 shape',
          'D (ARC-0606.1a; ARC-0607)',
          'Keep ARC-0412a semantics',
          'see PX-42',
          'per ARC-12',
          'after ARC-0973.5 landed',
        ],
      },
      [],
    )
    expect(releases[0].changes).toEqual(['A', 'B', 'D'])
  })
})
