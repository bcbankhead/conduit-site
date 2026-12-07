import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, dirname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SPECIFIER = /(?:from\s+|import\s*\(\s*|new URL\(\s*)['"`](\.{1,2}\/[^'"`$]*)['"`]/g

/** @param {string} dir @returns {string[]} */
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : /\.(m?js|astro)$/.test(e.name) ? [join(dir, e.name)] : [])

describe('repository boundary', () => {
  it('no relative import or URL in src/ or scripts/ resolves outside the repository', () => {
    const escapes = []
    for (const file of [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'scripts'))]) {
      for (const [, spec] of readFileSync(file, 'utf8').matchAll(SPECIFIER)) {
        const target = resolve(dirname(file), spec)
        if (relative(ROOT, target).startsWith('..' + sep) || relative(ROOT, target) === '..') escapes.push(`${relative(ROOT, file)}: ${spec}`)
      }
    }
    expect(escapes).toEqual([])
  })

  it('no source names the conduit app or its arc_system folder as a path', () => {
    const hits = []
    for (const file of [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'scripts'))]) {
      // WHY: sync-conduit.mjs reads a conduit checkout by design, and tests carry these strings as guard fixtures.
      if (file.endsWith('sync-conduit.mjs') || /\.test\.m?js$/.test(file)) continue
      const text = readFileSync(file, 'utf8')
      if (/['"`][^'"`\n]*(?:electron\/|arc_system\/)/.test(text)) hits.push(relative(ROOT, file))
    }
    expect(hits).toEqual([])
  })
})
