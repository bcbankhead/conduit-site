// The public site is written for outsiders. This guard fails when site source
// carries something that belongs only to the project's own working records:
// an internal ticket id, or text lifted from an agent-facing directive.
//
// It scans what can reach a visitor: every page, layout, component and style
// under website/src/. Test files are skipped, and JS/CSS comments are stripped
// first, because neither is ever served. HTML comments are kept: they ship.
//
// The employer-organisation name is checked by hand at verification, not
// here: a test that names it would commit the very string it guards against.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TICKET_ID } from '../scripts/publicText.mjs'

const SRC = fileURLToPath(new URL('.', import.meta.url))
const SCANNED = /\.(astro|md|mdx|css|js|ts)$/
const SKIPPED = /\.test\.[jt]s$/

/** Markers that only appear in agent-facing directive text. */
const DIRECTIVE_MARKERS = ['**Ack:**', 'arc_system/directives/']

/**
 * Every scanned file under a directory, recursively.
 * @param {string} dir
 * @returns {string[]}
 */
function siteFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return siteFiles(p)
    return SCANNED.test(e.name) && !SKIPPED.test(e.name) ? [p] : []
  })
}

/**
 * Source with block comments and whole-line `//` comments removed. A `//`
 * after code is left alone, so a URL such as https://… is never cut.
 * @param {string} text
 * @returns {string}
 */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

/**
 * The guard's findings for one file's text: each offending match, by kind.
 * @param {string} text
 * @returns {string[]}
 */
function findLeaks(text) {
  const body = stripComments(text)
  const leaks = []
  const id = body.match(new RegExp(TICKET_ID.source, 'g'))
  if (id) leaks.push(...id.map((m) => `ticket id ${m}`))
  for (const marker of DIRECTIVE_MARKERS) {
    if (body.includes(marker)) leaks.push(`directive marker ${marker}`)
  }
  return leaks
}

describe('public site content', () => {
  it('finds the site source to scan', () => {
    expect(siteFiles(SRC).length).toBeGreaterThan(0)
  })

  it('carries no internal ticket id or directive-only marker', () => {
    const found = siteFiles(SRC).flatMap((f) =>
      findLeaks(readFileSync(f, 'utf8')).map((leak) => `${relative(SRC, f)}: ${leak}`),
    )
    expect(found).toEqual([])
  })

  it('catches what it guards against, and spares comments', () => {
    expect(findLeaks('<p>Shipped in XY-1234.5</p>')).toEqual(['ticket id XY-1234.5'])
    expect(findLeaks('<p>See arc_system/directives/x.md</p>')).toEqual(['directive marker arc_system/directives/'])
    expect(findLeaks('// XY-1234 rationale\n/* XY-123 */\n<a href="https://example.com">x</a>')).toEqual([])
    expect(findLeaks('<!-- XY-1234 -->')).toEqual(['ticket id XY-1234'])
    expect(findLeaks('<dt>SHA-256</dt> ISO-8601 RFC-3339')).toEqual([])
  })
})
