/**
 * Whether a site-nav link names the page at `pathname`: the link's own path or any page under it.
 * GOTCHA: a sibling sharing the prefix (`/docs-legacy` against `/docs`) is not under it.
 * @param {string} pathname the page's URL path, with or without a trailing slash
 * @param {string} href the nav link's path, without a trailing slash
 * @returns {boolean}
 */
export function isCurrentNav(pathname, href) {
  const here = pathname.replace(/\/$/, '')
  return here === href || here.startsWith(`${href}/`)
}
