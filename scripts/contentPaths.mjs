import { join } from 'node:path'

// GOTCHA: resolved from process.cwd(), not import.meta.url, because Astro's build rewrites import.meta.url into its output folder.
// MUST: astro dev and astro build run from the repository root.
export const CONTENT_DIR = join(process.cwd(), 'content')
export const COMMANDS_DIR = join(CONTENT_DIR, 'commands')
export const CHANGELOG_SOURCE = join(CONTENT_DIR, 'changelog-source.json')
