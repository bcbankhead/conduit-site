import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isCurrentNav } from './siteNav.js'

describe('isCurrentNav', () => {
  it('matches the link itself, with or without a trailing slash', () => {
    expect(isCurrentNav('/docs', '/docs')).toBe(true)
    expect(isCurrentNav('/docs/', '/docs')).toBe(true)
  })

  it('matches a page under the link', () => {
    expect(isCurrentNav('/docs/commands', '/docs')).toBe(true)
    expect(isCurrentNav('/docs/commands/', '/docs')).toBe(true)
  })

  it('does not match a sibling sharing the prefix, or another page', () => {
    expect(isCurrentNav('/docs-legacy', '/docs')).toBe(false)
    expect(isCurrentNav('/download', '/docs')).toBe(false)
    expect(isCurrentNav('/', '/docs')).toBe(false)
  })

  it('is what Base.astro sets aria-current from', () => {
    const base = readFileSync(fileURLToPath(new URL('./layouts/Base.astro', import.meta.url)), 'utf8')
    expect(base).toMatch(/aria-current=\{isCurrentNav\(Astro\.url\.pathname, n\.href\)/)
  })
})
