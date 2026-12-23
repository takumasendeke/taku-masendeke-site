import type { Philosophy } from './types'
import json from './philosophy.json'

const worldview = json as Philosophy

/**
 * The Worldview page's data, apart from the rest (src/data/index.ts): only the lazy chunks import it
 * (the page and the search), so the other pages never download it.
 * Entries still marked `open` have no text yet: they wait in the JSON and stay off the site.
 */
export const philosophy: Philosophy = { ...worldview, domains: worldview.domains.map((d) => ({ ...d, entries: d.entries.filter((p) => !p.open) })) }
