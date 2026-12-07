// ARC-0973.5 — the command reference: the allowlist is the only way in, the
// drift rule fails on a missing or Summary-less file, and nothing internal
// reaches the page.
import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { COMMAND_ALLOWLIST, buildCommandReference, summaryOf, summarySegments } from './commandReference.mjs'
import { loadCommandReference } from './loadCommandReference.mjs'
import { fileURLToPath } from 'node:url'
import { TICKET_ID, assertPublic, denyTermsFromEnv, stripTicketIds } from './publicText.mjs'

const file = (summary) => `**Summary:** ${summary}\n\nBody text naming ARC-0001 and internals.\n`

describe('publicText (ARC-0973.5)', () => {
  it('strips parenthesised id groups and the space before them', () => {
    expect(stripTicketIds('Ship the page (ARC-0973.5).')).toBe('Ship the page.')
    expect(stripTicketIds('Fix it (ARC-0412a, ARC-0413) and more')).toBe('Fix it and more')
  })

  it('treats standard names of the id shape as text, not ids', () => {
    for (const name of ['SHA-256', 'UTF-8', 'ISO-8601']) {
      expect(TICKET_ID.test(`hashed with ${name}`)).toBe(false)
      expect(() => assertPublic(`hashed with ${name}`, [], 'x')).not.toThrow()
      expect(stripTicketIds(`Hash it (${name}).`)).toBe(`Hash it (${name}).`)
    }
    expect(TICKET_ID.test('after ARC-0973.2 landed')).toBe(true)
    expect(stripTicketIds('Ship it (ARC-0973.2).')).toBe('Ship it.')
  })

  it('leaves inline ids for the caller to judge', () => {
    expect(stripTicketIds('as ARC-0461 said')).toBe('as ARC-0461 said')
  })

  it('throws on a surviving id or a deny term, without echoing the term', () => {
    expect(() => assertPublic('see ARC-1234', [], 'x')).toThrow(/ARC-1234/)
    expect(() => assertPublic('keep ARC-0412a semantics', [], 'x')).toThrow(/ARC-0412a/)
    expect(() => assertPublic('see PX-42', [], 'x')).toThrow(/PX-42/)
    expect(() => assertPublic('after ARC-0973.5 landed', [], 'x')).toThrow(/ARC-0973\.5 would/)
    expect(() => assertPublic('built at Acme Corp', ['acme'], 'x')).toThrow(/SITE_DENY_TERMS/)
    expect(() => assertPublic('built at Acme Corp', ['acme'], 'x')).not.toThrow(/acme/i)
    expect(() => assertPublic('plain text', ['acme'], 'x')).not.toThrow()
  })

  it('requires deny terms under CI and only warns locally', () => {
    expect(() => denyTermsFromEnv({ CI: 'true' })).toThrow(/SITE_DENY_TERMS/)
    expect(denyTermsFromEnv({}).warning).toMatch(/not set/)
    expect(denyTermsFromEnv({ CI: 'true', SITE_DENY_TERMS: ' a, b ,' })).toEqual({ terms: ['a', 'b'], warning: null })
  })
})

describe('buildCommandReference (ARC-0973.5)', () => {
  it('throws naming an allowlisted file that is missing', () => {
    expect(() => buildCommandReference([{ name: 'arc-gone', text: null }], [])).toThrow(/arc-gone\.md is allowlisted but missing/)
  })

  it('throws naming a file with no Summary line', () => {
    expect(() => buildCommandReference([{ name: 'arc-bare', text: '# Title\n' }], [])).toThrow(/arc-bare\.md has no \*\*Summary:\*\* line/)
  })

  it('renders name and summary only, sorted, ids stripped', () => {
    const out = buildCommandReference(
      [
        { name: 'arc-b', text: file('Second command (ARC-0100).') },
        { name: 'arc-a', text: file('First command.') },
      ],
      [],
    )
    expect(out).toEqual([
      { name: 'arc-a', summary: 'First command.' },
      { name: 'arc-b', summary: 'Second command.' },
    ])
  })

  it('throws on a deny term or an inline id in a summary', () => {
    expect(() => buildCommandReference([{ name: 'arc-a', text: file('Made at Acme.') }], ['acme'])).toThrow(/arc-a\.md/)
    expect(() => buildCommandReference([{ name: 'arc-a', text: file('Per ARC-0100 rules.') }], [])).toThrow(/ARC-0100/)
  })

  it('splits inline code spans from text', () => {
    expect(summarySegments('Run `a` then <b>')).toEqual([
      { code: false, text: 'Run ' },
      { code: true, text: 'a' },
      { code: false, text: ' then <b>' },
    ])
    expect(summarySegments('odd ` tick')).toEqual([{ code: false, text: 'odd ` tick' }])
  })
})

describe('loadCommandReference (ARC-0973.5)', () => {
  /** A temp snapshot folder holding every allowlisted file, plus extras. */
  function fixtureRoot(extra = {}, skip = '') {
    const dir = join(mkdtempSync(join(tmpdir(), 'cmdref-')), 'commands')
    mkdirSync(dir, { recursive: true })
    for (const name of COMMAND_ALLOWLIST) if (name !== skip) writeFileSync(join(dir, `${name}.md`), file(`Does ${name}.`))
    for (const [name, text] of Object.entries(extra)) writeFileSync(join(dir, name), text)
    return dir
  }

  it('reads only allowlisted files; a non-allowlisted file never appears', () => {
    const out = loadCommandReference(fixtureRoot({ 'arc-secret.md': file('Must not publish.') }), {})
    expect(out.map((c) => c.name)).not.toContain('arc-secret')
    expect(out.some((c) => c.summary.includes('Must not publish'))).toBe(false)
    expect(out).toHaveLength(COMMAND_ALLOWLIST.length)
  })

  it('fails when an allowlisted file is absent from disk', () => {
    expect(() => loadCommandReference(fixtureRoot({}, 'arc-start'), {})).toThrow(/arc-start\.md is allowlisted but missing/)
  })

  it('drift: every allowlisted command in the committed snapshot exists, has a Summary line and is public', () => {
    const out = loadCommandReference(fileURLToPath(new URL('../content/commands', import.meta.url)), {})
    expect(out.map((c) => c.name)).toEqual([...COMMAND_ALLOWLIST].sort((a, b) => a.localeCompare(b)))
    for (const c of out) expect(c.summary.length).toBeGreaterThan(0)
  })

  it('summaryOf reads the line after the marker', () => {
    expect(summaryOf('x\n**Summary:** Does a thing.\nmore')).toBe('Does a thing.')
    expect(summaryOf('no marker')).toBeNull()
  })
})
