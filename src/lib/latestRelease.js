// ARC-0973.2 — the one reader of releases/latest.json, the manifest the
// release workflow (.github/workflows/release-windows.yml) writes last after
// uploading an installer. /download renders a release only through
// parseManifest: a manifest missing any field, or carrying one of the wrong
// shape, is no release at all, so the page shows its unavailable state rather
// than a partial one. Import-free, so it sits in tsconfig.json's `include`.

/**
 * A published Windows release, exactly as /download may render it.
 * @typedef {{
 *   version: string,
 *   file: string,
 *   size: number,
 *   sha256: string,
 *   publishedAt: string,
 * }} Release
 */

/** Where the manifest is served, relative to the site origin. */
export const MANIFEST_PATH = '/releases/latest.json'

const VERSION = /^\d+\.\d+\.\d+$/
const SHA256 = /^[0-9a-f]{64}$/
// An ISO-8601 UTC instant, as Date#toISOString writes it.
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/

/**
 * The installer's file name for a version. The workflow names it so, and a
 * manifest whose `file` disagrees is refused: the download link is built from
 * this field, so it may never point anywhere else.
 * @param {string} version
 * @returns {string}
 */
export function installerFile(version) {
  return `Conduit-Setup-${version}.exe`
}

/**
 * The validated release a manifest describes, or null when any field is
 * missing or malformed.
 * @param {unknown} json the parsed manifest body
 * @returns {Release | null}
 */
export function parseManifest(json) {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null
  const m = /** @type {Record<string, unknown>} */ (json)
  const { version, file, size, sha256, publishedAt } = m
  if (typeof version !== 'string' || !VERSION.test(version)) return null
  if (typeof file !== 'string' || file !== installerFile(version)) return null
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) return null
  if (typeof sha256 !== 'string' || !SHA256.test(sha256)) return null
  if (typeof publishedAt !== 'string' || !INSTANT.test(publishedAt) || Number.isNaN(Date.parse(publishedAt))) return null
  return { version, file, size, sha256, publishedAt }
}

/**
 * Whether `v` is a release version, `<major>.<minor>.<patch>` with no leading
 * `v`. The changelog reads it so its release tags follow this same rule.
 * @param {string} v
 * @returns {boolean}
 */
export function isReleaseVersion(v) {
  return VERSION.test(v)
}

/**
 * Orders two release versions numerically, part by part: negative when `a`
 * is older, positive when newer, 0 when equal. The release workflow reads it
 * so latest.json never moves back to an older tag.
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareVersions(a, b) {
  for (const v of [a, b]) if (!VERSION.test(v)) throw new RangeError(`not a release version: ${v}`)
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) if (pa[i] !== pb[i]) return pa[i] - pb[i]
  return 0
}

/**
 * What /download shows: the release, or why there is none.
 * @typedef {{ state: 'ready', release: Release } | { state: 'unavailable', reason: string }} Lookup
 */

/**
 * Fetches and validates the manifest. Never throws: every failure is an
 * `unavailable` lookup carrying its cause, which the page prints.
 * @param {(path: string, init: { cache: 'no-store' }) => Promise<{ ok: boolean, status: number, json: () => Promise<unknown> }>} fetchFn
 * @returns {Promise<Lookup>}
 */
export async function lookupRelease(fetchFn) {
  let body
  try {
    const res = await fetchFn(MANIFEST_PATH, { cache: 'no-store' })
    if (!res.ok) return { state: 'unavailable', reason: `the release manifest answered HTTP ${res.status}` }
    body = await res.json()
  } catch (err) {
    return { state: 'unavailable', reason: err instanceof Error ? err.message : JSON.stringify(err) }
  }
  const release = parseManifest(body)
  if (!release) return { state: 'unavailable', reason: 'the release manifest is incomplete or malformed' }
  return { state: 'ready', release }
}

/**
 * The installer's download path on the site.
 * @param {Release} release
 * @returns {string}
 */
export function downloadPath(release) {
  return `/releases/${release.file}`
}

/**
 * A byte count for people: binary units, one decimal from KB up.
 * @param {number} bytes
 * @returns {string}
 */
export function formatSize(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) throw new RangeError(`not a byte count: ${bytes}`)
  const units = ['KB', 'MB', 'GB']
  if (bytes < 1024) return `${bytes} B`
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(1)} ${units[unit]}`
}
