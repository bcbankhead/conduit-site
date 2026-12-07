// SIDE: writes src/styles/theme.css from themes/; runs before every astro dev and build, output uncommitted.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { SITE_THEME_FILES, siteTheme, siteThemeCss } from '../src/themeTokens.js'

const themes = new URL('../themes/', import.meta.url)
const read = (name) => siteTheme(JSON.parse(readFileSync(new URL(name, themes), 'utf8')))

const out = fileURLToPath(new URL('../src/styles/theme.css', import.meta.url))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, siteThemeCss(Object.fromEntries(Object.entries(SITE_THEME_FILES).map(([name, file]) => [name, read(file)]))))
