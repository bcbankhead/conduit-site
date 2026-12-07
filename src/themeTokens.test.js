import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { SITE_TOKENS, SITE_THEME_FILES, SITE_INNER_THEMES, HOME_EDGE_THEMES, siteTheme, themeToCss, siteThemeCss } from './themeTokens.js'

/** @param {string} file */
const theme = (file) => siteTheme(JSON.parse(readFileSync(
  fileURLToPath(new URL(`../themes/${file}`, import.meta.url)), 'utf8')))
const SECTIONS = Object.keys(SITE_THEME_FILES)
/** @returns {Record<string, import('./themeTokens.js').Theme>} */
const allThemes = () => Object.fromEntries(Object.entries(SITE_THEME_FILES).map(([name, file]) => [name, theme(file)]))

/**
 * The declarations of the first block opened by `selector {`.
 * @param {string} css @param {string} selector
 */
const block = (css, selector) => {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) return null
  return css.slice(start, css.indexOf('}', start))
}

describe('website theme derivation', () => {
  for (const [name, file] of Object.entries(SITE_THEME_FILES)) {
    it(`${file} carries every token the site names`, () => {
      const colors = theme(file).colors
      const missing = SITE_TOKENS.filter((t) => typeof colors[t] !== 'string')
      expect(missing).toEqual([])
      expect(name).toMatch(/^[a-z]+$/)
    })
  }

  it('home sections run graphite, silica, alabaster, rayleigh', () => {
    expect(SECTIONS).toEqual(['graphite', 'silica', 'alabaster', 'rayleigh'])
  })

  it('the inner grounds name home sections', () => {
    expect(SECTIONS).toContain(SITE_INNER_THEMES.dark)
    expect(SECTIONS).toContain(SITE_INNER_THEMES.light)
  })

  it('every file under themes/ is a home section', () => {
    const files = readdirSync(fileURLToPath(new URL('../themes/', import.meta.url))).sort()
    expect(files).toEqual(Object.values(SITE_THEME_FILES).sort())
  })

  it('emits each token as a custom property with the theme value', () => {
    const dark = theme(SITE_THEME_FILES.graphite)
    const css = themeToCss(dark, SITE_TOKENS)
    for (const t of SITE_TOKENS) expect(css).toContain(`--${t}: ${dark.colors[t]};`)
  })

  it('emits under the selector it is given', () => {
    expect(themeToCss({ colors: { text: '#fff' } }, ['text'], '.s-x')).toBe('.s-x {\n  --text: #fff;\n}\n')
  })

  it('throws naming a token the theme lacks', () => {
    expect(() => themeToCss({ mode: 'x', colors: { text: '#fff' } }, ['text', 'accent']))
      .toThrow(/lacks token\(s\): accent/)
  })

  it('names the section, not its mode, when a section theme lacks a token', () => {
    const themes = allThemes()
    const { accent: _dropped, ...rest } = themes.silica.colors
    themes.silica = { mode: 'light', colors: rest }
    expect(() => siteThemeCss(themes)).toThrow(/^themeToCss: theme "silica" lacks token\(s\): accent$/)
  })

  it('throws when a section has no theme loaded', () => {
    const { rayleigh: _dropped, ...themes } = allThemes()
    expect(() => siteThemeCss(themes)).toThrow(/no theme loaded for "rayleigh"/)
  })

  it('throws when the theme has no colors object', () => {
    expect(() => themeToCss(/** @type {any} */ ({}), ['text'])).toThrow(/no colors object/)
    expect(() => themeToCss(/** @type {any} */ (undefined), ['text'])).toThrow(/no colors object/)
    expect(() => themeToCss(/** @type {any} */ ({ colors: 'red' }), ['text'])).toThrow(/no colors object/)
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
    expect(out).toBe(siteThemeCss(allThemes()))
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

  it('grounds inner pages on graphite, with alabaster under prefers-color-scheme: light', () => {
    const themes = allThemes()
    const css = siteThemeCss(themes)
    const [darkPart, rest] = css.split('@media (prefers-color-scheme: light)')
    const lightPart = rest.slice(0, rest.indexOf('.s-'))
    expect(block(darkPart, ':root')).toContain(`--bg-deep: ${themes.graphite.colors['bg-deep']};`)
    expect(block(lightPart, ':root')).toContain(`--bg-deep: ${themes.alabaster.colors['bg-deep']};`)
  })

  it('emits one .s-<name> block per section, in page order, carrying that section\'s values', () => {
    const themes = allThemes()
    const css = siteThemeCss(themes)
    const positions = SECTIONS.map((name) => css.indexOf(`.s-${name} {`))
    expect(positions.every((p) => p > css.indexOf('@media'))).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    for (const name of SECTIONS) {
      const decl = block(css, `.s-${name}`)
      for (const t of SITE_TOKENS) expect(decl).toContain(`--${t}: ${themes[name].colors[t]};`)
    }
  })

  it('home header and footer take the themes of the home page\'s first and last sections', () => {
    expect(HOME_EDGE_THEMES).toEqual({ header: SECTIONS[0], footer: SECTIONS[SECTIONS.length - 1] })
    const index = readFileSync(fileURLToPath(new URL('./pages/index.astro', import.meta.url)), 'utf8')
    const order = [...index.matchAll(/<section class="sec s-([a-z]+)"/g)].map((m) => m[1])
    expect(order).toEqual(SECTIONS)
    expect(index).toMatch(/<Base\b[^>]*\bhome\b/)
    const base = readFileSync(fileURLToPath(new URL('./layouts/Base.astro', import.meta.url)), 'utf8')
    expect(base).toContain('[`s-${HOME_EDGE_THEMES.header}`]: home')
    expect(base).toContain('[`s-${HOME_EDGE_THEMES.footer}`]: home')
  })

  it('no site stylesheet or component style carries a literal colour', () => {
    const src = fileURLToPath(new URL('.', import.meta.url))
    /** @param {string} dir @returns {string[]} */
    const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : /\.(css|astro)$/.test(e.name) && e.name !== 'theme.css' ? [join(dir, e.name)] : [])
    const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:white|black)\b(?!-)/i
    expect(LITERAL.test('white-space: nowrap')).toBe(false)
    expect(LITERAL.test('color: white;')).toBe(true)
    const hits = walk(src).filter((file) => {
      const text = readFileSync(file, 'utf8')
      const styles = file.endsWith('.css') ? [text] : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
      return styles.some((s) => LITERAL.test(s.replace(/\/\*[\s\S]*?\*\//g, '')))
    })
    expect(hits).toEqual([])
  })
})
