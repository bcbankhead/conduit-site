import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { SITE_TOKENS, SITE_THEME_FILES, siteTheme, themeToCss, siteThemeCss } from './themeTokens.js'

/** @param {string} name */
const theme = (name) => siteTheme(JSON.parse(readFileSync(
  fileURLToPath(new URL(`../themes/${name}`, import.meta.url)), 'utf8')))
const DARK = SITE_THEME_FILES.dark
const LIGHT = SITE_THEME_FILES.light

describe('website theme derivation', () => {
  for (const name of [DARK, LIGHT]) {
    it(`${name} carries every token the site names`, () => {
      const colors = theme(name).colors
      const missing = SITE_TOKENS.filter((t) => typeof colors[t] !== 'string')
      expect(missing).toEqual([])
    })
  }

  it('emits each token as a custom property with the theme value', () => {
    const dark = theme(DARK)
    const css = themeToCss(dark, SITE_TOKENS)
    for (const t of SITE_TOKENS) expect(css).toContain(`--${t}: ${dark.colors[t]};`)
  })

  it('throws naming a token the theme lacks', () => {
    expect(() => themeToCss({ mode: 'x', colors: { text: '#fff' } }, ['text', 'accent']))
      .toThrow(/lacks token\(s\): accent/)
  })

  it('throws when the theme has no colors object', () => {
    expect(() => themeToCss({}, ['text'])).toThrow(/no colors object/)
    expect(() => themeToCss(undefined, ['text'])).toThrow(/no colors object/)
    expect(() => themeToCss({ colors: 'red' }, ['text'])).toThrow(/no colors object/)
  })

  it('names no mode when a theme without one lacks a token', () => {
    expect(() => themeToCss({ colors: {} }, ['text']))
      .toThrow(/^themeToCss: theme lacks token\(s\): text$/)
  })

  it('every token the site names is read by the site CSS', () => {
    const css = readFileSync(fileURLToPath(new URL('./styles/global.css', import.meta.url)), 'utf8')
    const unread = SITE_TOKENS.filter((t) => !css.includes(`var(--${t})`))
    expect(unread).toEqual([])
  })

  it('gen-theme.mjs writes theme.css from the theme files', () => {
    const script = fileURLToPath(new URL('../scripts/gen-theme.mjs', import.meta.url))
    execFileSync(process.execPath, [script], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
    const out = readFileSync(fileURLToPath(new URL('./styles/theme.css', import.meta.url)), 'utf8')
    expect(out).toBe(siteThemeCss(theme(DARK), theme(LIGHT)))
  })

  it('siteTheme keeps a flat theme and its mode', () => {
    expect(siteTheme({ mode: 'dark', colors: { text: '#fff' } })).toEqual({ mode: 'dark', colors: { text: '#fff' } })
    expect(siteTheme({ colors: { text: '#fff' } })).toEqual({ colors: { text: '#fff' } })
  })

  it('siteTheme throws on a malformed theme', () => {
    expect(() => siteTheme('nope')).toThrow(/^siteTheme: theme is not an object$/)
    expect(() => siteTheme(null)).toThrow(/not an object/)
    expect(() => siteTheme({ mode: 1, colors: {} })).toThrow(/mode is not a string/)
    expect(() => siteTheme({ mode: 'dark' })).toThrow(/^siteTheme: theme "dark" has no colors object$/)
    expect(() => siteTheme({ colors: ['#fff'] })).toThrow(/no colors object/)
    expect(() => siteTheme({ mode: 'dark', colors: { text: '#fff', accent: 3, border: null } }))
      .toThrow(/^siteTheme: theme "dark" has non-string value\(s\): accent, border$/)
  })

  it('throws on a value that could escape its declaration', () => {
    expect(() => themeToCss({ colors: { text: '#fff; } body { color: red' } }, ['text']))
      .toThrow(/unsafe value/)
  })

  it('puts the light theme under prefers-color-scheme: light', () => {
    const css = siteThemeCss(theme(DARK), theme(LIGHT))
    const [darkPart, lightPart] = css.split('@media (prefers-color-scheme: light)')
    expect(darkPart).toContain(`--bg-deep: ${theme(DARK).colors['bg-deep']};`)
    expect(lightPart).toContain(`--bg-deep: ${theme(LIGHT).colors['bg-deep']};`)
  })
})
