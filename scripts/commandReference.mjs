// ARC-0973.5 — the command reference /docs/commands renders: each published
// command's name and its one `**Summary:**` line, never the file's body.
// A command is published by decision, never by existing in
// arc_system/config/commands/: only the names below are read, and adding one
// is that decision. Pure; loadCommandReference.mjs does the reading.
import { assertPublic, stripTicketIds } from './publicText.mjs'

/** The command files the site publishes, by name without `.md`. */
export const COMMAND_ALLOWLIST = Object.freeze([
  'arc-adapt-interrogation',
  'arc-adapt-skill',
  'arc-audit',
  'arc-baseline',
  'arc-begin-work',
  'arc-build-plan',
  'arc-calibrate',
  'arc-cleanup',
  'arc-clear',
  'arc-cluster',
  'arc-code-review',
  'arc-conductor',
  'arc-debrief',
  'arc-init',
  'arc-integrate',
  'arc-notion',
  'arc-pr-comments',
  'arc-promote',
  'arc-resume',
  'arc-resume-action',
  'arc-revisit',
  'arc-scratchpad',
  'arc-source-control',
  'arc-standup',
  'arc-start',
])

/**
 * A command file as read: its name, and its text or null when absent.
 * @typedef {{ name: string, text: string | null }} CommandSource
 */

/**
 * One published command.
 * @typedef {{ name: string, summary: string }} CommandEntry
 */

/**
 * A run of summary text; `code` runs render as inline code, the rest as text.
 * @typedef {{ code: boolean, text: string }} SummarySegment
 */

const SUMMARY = /^\*\*Summary:\*\*[ \t]*(.+)$/m

/**
 * The one-line summary of a command file, or null when it has none.
 * @param {string} text
 * @returns {string | null}
 */
export function summaryOf(text) {
  const m = text.match(SUMMARY)
  return m ? m[1].trim() : null
}

/**
 * The command reference. Throws, naming the file, when one is missing or has
 * no Summary line, so a rename or removal fails the build rather than
 * shipping a stale page; throws when a summary carries an id or deny term.
 * @param {readonly CommandSource[]} sources
 * @param {readonly string[]} denyTerms
 * @returns {CommandEntry[]}
 */
export function buildCommandReference(sources, denyTerms) {
  const entries = sources.map(({ name, text }) => {
    if (text === null) throw new Error(`Command reference: ${name}.md is allowlisted but missing`)
    const raw = summaryOf(text)
    if (raw === null) throw new Error(`Command reference: ${name}.md has no **Summary:** line`)
    const summary = stripTicketIds(raw)
    assertPublic(`${name} ${summary}`, denyTerms, `Command reference: ${name}.md`)
    return { name, summary }
  })
  return entries.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Splits a summary on backtick code spans. An unmatched backtick is text.
 * @param {string} summary
 * @returns {SummarySegment[]}
 */
export function summarySegments(summary) {
  /** @type {SummarySegment[]} */
  const out = []
  const re = /`([^`]+)`/g
  let last = 0
  for (const m of summary.matchAll(re)) {
    const at = m.index ?? 0
    if (at > last) out.push({ code: false, text: summary.slice(last, at) })
    out.push({ code: true, text: m[1] })
    last = at + m[0].length
  }
  if (last < summary.length) out.push({ code: false, text: summary.slice(last) })
  return out
}
