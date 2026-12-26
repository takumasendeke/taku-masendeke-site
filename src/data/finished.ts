/** Marks what the owner still has to supply in src/data/*.json. */
const TODO = 'TODO: POPULATE_USER_DATA'

/**
 * What the owner still has to supply waits in the JSON and stays off the site: a placeholder takes
 * its whole sentence and whatever follows it along. Shared by the app (index.ts) and by the build
 * (vite.seo.ts), so this file imports nothing.
 */
export const finished = <T>(v: unknown): T =>
  (typeof v === 'string'
    ? v.includes(TODO)
      ? v.slice(0, v.lastIndexOf('. ', v.indexOf(TODO)) + 1)
      : v
    : Array.isArray(v)
      ? v.map((x) => finished(x))
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, finished(x)]))
        : v) as T
