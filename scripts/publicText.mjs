// ARC-0973.5 — the one guard every generated site page passes through. Text
// generated from the repo (command summaries, commit subjects) is written for
// agents and carries internal ticket ids; a deny list, held as a CI secret and
// never committed, names what must never reach the public site at all.
// Pure and import-free, so it sits in tsconfig.json's `include`.

/** Standard names of the ticket-id shape (SHA-256, UTF-8, ISO-8601) are not ids. */
const NOT_STANDARD = '(?!(?:SHA|AES|ISO|RFC|UTF|RSA|ECMA|IEEE|CVE|TLS)-)'

/** A parenthesised group of ticket ids, e.g. ` (ARC-0973.2)` or ` (ARC-1, ARC-0412a)`. */
const ID_GROUP = new RegExp(
  String.raw`\s*\(\s*${NOT_STANDARD}[A-Z]{2,}-\d+[0-9A-Za-z.]*(?:\s*[,;/]\s*(?:and\s+)?${NOT_STANDARD}[A-Z]{2,}-\d+[0-9A-Za-z.]*)*\s*\)`,
  'g',
)

/**
 * Any ticket-id-shaped token that survives stripping, in the same token shape
 * ID_GROUP strips: any digit count, and a suffix such as `a` or `.2`.
 * The one id predicate for every site guard, generated pages and site source alike.
 */
export const TICKET_ID = new RegExp(String.raw`\b${NOT_STANDARD}[A-Z]{2,}-\d+[0-9A-Za-z]*(?:\.[0-9A-Za-z]+)*`)

/**
 * Removes parenthesised ticket-id groups and the whitespace they leave.
 * Ids written inline in a sentence are not removed: that would leave the
 * sentence broken, so callers decide what to do with text that still matches
 * TICKET_ID.
 * @param {string} s
 * @returns {string}
 */
export function stripTicketIds(s) {
  return s
    .replace(ID_GROUP, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Whether text contains any deny term, case-insensitively.
 * @param {string} text
 * @param {readonly string[]} denyTerms
 * @returns {boolean}
 */
export function hasDenyTerm(text, denyTerms) {
  const lower = text.toLowerCase()
  return denyTerms.some((t) => t !== '' && lower.includes(t.toLowerCase()))
}

/**
 * Throws when text still carries a ticket id or any deny term. The error
 * names the label, never the matched deny term, which is itself a secret.
 * @param {string} text
 * @param {readonly string[]} denyTerms
 * @param {string} label  what the text is, for the error message
 * @returns {void}
 */
export function assertPublic(text, denyTerms, label) {
  const id = text.match(TICKET_ID)
  if (id) throw new Error(`${label}: internal ticket id ${id[0]} would be published`)
  if (hasDenyTerm(text, denyTerms)) throw new Error(`${label}: contains a SITE_DENY_TERMS entry`)
}

/**
 * The deny terms from an environment. `SITE_DENY_TERMS` is comma-separated.
 * Missing under CI is an error; missing locally is a warning, returned rather
 * than printed so this stays pure.
 * @param {Readonly<Record<string, string | undefined>>} env
 * @returns {{ terms: string[], warning: string | null }}
 */
export function denyTermsFromEnv(env) {
  const terms = (env.SITE_DENY_TERMS ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t !== '')
  if (terms.length > 0) return { terms, warning: null }
  if (env.CI) throw new Error('SITE_DENY_TERMS is not set; the site build refuses to run unguarded under CI')
  return { terms, warning: 'SITE_DENY_TERMS is not set; generated pages are checked for ticket ids only' }
}
