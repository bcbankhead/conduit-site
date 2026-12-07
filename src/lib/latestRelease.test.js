import { describe, it, expect } from 'vitest'
import { parseManifest, formatSize, installerFile, downloadPath, compareVersions, lookupRelease, MANIFEST_PATH } from './latestRelease.js'

// ARC-0973.2 — /download renders a release only through parseManifest.
const SHA = 'a'.repeat(64)
const good = () => ({
  version: '1.2.3',
  file: 'Conduit-Setup-1.2.3.exe',
  size: 104857600,
  sha256: SHA,
  publishedAt: '2026-11-14T12:00:00.000Z',
})

describe('parseManifest', () => {
  it('returns the release a well-formed manifest describes', () => {
    expect(parseManifest(good())).toEqual(good())
  })

  it('drops fields it does not know', () => {
    expect(parseManifest({ ...good(), extra: 'x' })).toEqual(good())
  })

  it('refuses a non-object', () => {
    for (const bad of [null, undefined, 'x', 3, [], [good()]]) expect(parseManifest(bad)).toBeNull()
  })

  it('refuses a manifest missing any one field, so nothing partial renders', () => {
    for (const key of Object.keys(good())) {
      const m = /** @type {Record<string, unknown>} */ (good())
      delete m[key]
      expect(parseManifest(m)).toBeNull()
    }
  })

  it('refuses a malformed field', () => {
    const cases = [
      { version: 'v1.2.3' },
      { version: '1.2' },
      { file: 'Conduit-Setup-1.2.4.exe' },
      { file: '../evil.exe' },
      { file: 'https://example.com/Conduit-Setup-1.2.3.exe' },
      { size: 0 },
      { size: -1 },
      { size: 1.5 },
      { size: '100' },
      { sha256: 'A'.repeat(64) },
      { sha256: 'a'.repeat(63) },
      { publishedAt: 'yesterday' },
      { publishedAt: '2026-13-45T99:99:99Z' },
    ]
    for (const override of cases) expect(parseManifest({ ...good(), ...override })).toBeNull()
  })
})

describe('formatSize', () => {
  it('formats bytes in binary units', () => {
    expect(formatSize(512)).toBe('512 B')
    expect(formatSize(1536)).toBe('1.5 KB')
    expect(formatSize(104857600)).toBe('100.0 MB')
    expect(formatSize(3 * 1024 ** 3)).toBe('3.0 GB')
  })

  it('refuses a non-count', () => {
    expect(() => formatSize(-1)).toThrow(RangeError)
    expect(() => formatSize(Number.NaN)).toThrow(RangeError)
  })
})

describe('paths', () => {
  it('names the installer the way the release workflow does', () => {
    expect(installerFile('1.2.3')).toBe('Conduit-Setup-1.2.3.exe')
    expect(downloadPath(good())).toBe('/releases/Conduit-Setup-1.2.3.exe')
    expect(MANIFEST_PATH).toBe('/releases/latest.json')
  })
})

describe('compareVersions', () => {
  it('orders versions part by part, numerically', () => {
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0)
    expect(compareVersions('0.9.1', '1.0.0')).toBeLessThan(0)
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0)
    expect(compareVersions('1.2.10', '1.2.9')).toBeGreaterThan(0)
  })

  it('refuses a non-release version', () => {
    expect(() => compareVersions('v1.2.3', '1.2.3')).toThrow(RangeError)
    expect(() => compareVersions('1.2.3', '1.2')).toThrow(RangeError)
  })
})

describe('lookupRelease', () => {
  /** @param {{ ok?: boolean, status?: number, body?: unknown, throws?: unknown, bodyThrows?: unknown }} o */
  const fakeFetch = (o) => {
    /** @type {Array<[string, unknown]>} */
    const calls = []
    /** @param {string} path @param {{ cache: 'no-store' }} init */
    const fn = async (path, init) => {
      calls.push([path, init])
      if (o.throws !== undefined) throw o.throws
      return {
        ok: o.ok ?? true,
        status: o.status ?? 200,
        json: async () => {
          if (o.bodyThrows !== undefined) throw o.bodyThrows
          return o.body
        },
      }
    }
    return { fn, calls }
  }

  it('fetches the manifest uncached and answers the release it describes', async () => {
    const { fn, calls } = fakeFetch({ body: good() })
    expect(await lookupRelease(fn)).toEqual({ state: 'ready', release: good() })
    expect(calls).toEqual([['/releases/latest.json', { cache: 'no-store' }]])
  })

  it('names the HTTP status of a refused request', async () => {
    const { fn } = fakeFetch({ ok: false, status: 404 })
    expect(await lookupRelease(fn)).toEqual({ state: 'unavailable', reason: 'the release manifest answered HTTP 404' })
  })

  it('carries a network or JSON error as its reason', async () => {
    expect(await lookupRelease(fakeFetch({ throws: new TypeError('Failed to fetch') }).fn))
      .toEqual({ state: 'unavailable', reason: 'Failed to fetch' })
    expect(await lookupRelease(fakeFetch({ bodyThrows: new SyntaxError('Unexpected token <') }).fn))
      .toEqual({ state: 'unavailable', reason: 'Unexpected token <' })
    expect(await lookupRelease(fakeFetch({ throws: 'offline' }).fn))
      .toEqual({ state: 'unavailable', reason: '"offline"' })
  })

  it('refuses a malformed manifest rather than rendering part of it', async () => {
    const { fn } = fakeFetch({ body: { ...good(), sha256: 'nope' } })
    expect(await lookupRelease(fn)).toEqual({ state: 'unavailable', reason: 'the release manifest is incomplete or malformed' })
  })
})
