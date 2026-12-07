// The pages under pages/docs/: the concept pages, read from their own
// frontmatter, plus the generated command reference, which is an .astro page
// with no frontmatter and so is listed here by hand. Sorted by `order`.
// Docs.astro's sidebar and docs/index.astro both read this one list, so the
// two can never list different sets.
//
// The glob sits inside docPages(), evaluated at render, never at module load:
// every .md page renders through Docs.astro, which imports this file, whose
// eager glob imports that same page back. At module load the bundle builds the
// glob's map before that page's own module is assigned, so its entry is
// undefined and the build fails rendering it.

/** @typedef {{ href: string, title: string, description: string, order: number }} DocPage */

/**
 * pages/docs/commands.astro. Title and description match that page's own.
 * @type {DocPage}
 */
const COMMANDS_PAGE = {
  href: '/docs/commands',
  title: 'Commands',
  description: "Every command Conduit's sessions accept, with what each one does.",
  order: 7,
}

/**
 * Every docs page, sorted by `order`.
 * @returns {DocPage[]}
 */
export function docPages() {
  /** @type {Record<string, { url: string, frontmatter: { title: string, description: string, order: number } }>} */
  const modules = import.meta.glob('./pages/docs/*.md', { eager: true })
  return [
    ...Object.values(modules).map((m) => ({
      href: m.url,
      title: m.frontmatter.title,
      description: m.frontmatter.description,
      order: m.frontmatter.order,
    })),
    COMMANDS_PAGE,
  ].sort((a, b) => a.order - b.order)
}
