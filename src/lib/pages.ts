/**
 * What the pages are called and where they live: shared by the app and by the build
 * (vite.seo.ts), so this file imports nothing and touches neither the DOM nor Vite's globals.
 */
interface Who {
  name: string
  title: string
  location: string
}

/** The browser tab on Engineer and Life. */
export const siteTitle = (p: Who) => `${p.name} — ${p.title}, ${p.location.split(',')[0].trim()}`
/** The browser tab on Worldview. */
export const worldviewTitle = (p: Who) => `Worldview — ${p.name}`
/** The browser tab on a project's page. */
export const projectTitle = (title: string, p: Who) => `${title} — ${p.name}`

// Addresses of their own under the site's: real files in the build, so a shared link has its own preview.
export const WORLDVIEW_PATH = 'worldview/'
export const projectPath = (id: string) => `projects/${id}/`
