import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { siteTitle, WORLDVIEW_PATH, worldviewTitle } from './src/lib/pages.ts'

/**
 * Search and link-preview metadata, written into the two pages at build time from the site's own
 * data (src/data/profile.json, projects.json and philosophy.json), so every fact lives in one
 * place. The home page (Engineer and Life) is index.html; Worldview has a file of its own at
 * /worldview/, the same app under its own head, since link previews ignore everything after a #.
 * Each page gets:
 *
 *  - title, description, canonical, Open Graph and Twitter card tags, with absolute URLs
 *  - JSON-LD: WebSite, ProfilePage and Person (alternate names, links, school, skills) on the home
 *    page, WebPage on Worldview
 *  - a plain copy of the essentials inside #root, for crawlers and readers without JavaScript;
 *    React replaces it on its first render, and it only fades in if that render is slow
 *
 * and the site gets Search Console's verification tag (profile.json, seo.googleSiteVerification; on
 * the home page), robots.txt, sitemap.xml and, once it is served from the root of its host, a
 * forwarder for its old address (OLD).
 *
 * `site` is the public address with a trailing slash (SITE_URL in the deploy workflow).
 */

/**
 * The path the site had while the repository was a project site (https://takumasendeke.github.io/
 * taku-masendeke-site/), before it became the user site, served from the root (Dec 2026). Links
 * to it are out in the world, so a build for the root forwards any path under it to the same path
 * at the root, hash and all: a script at the top of index.html (and of 404.html, the deploy's copy
 * of it, which GitHub Pages serves for every other old path: the CV, the preview image) and a copy
 * of the page at the old address itself, so link previews and search engines still find the page
 * there (with the canonical address pointing at the root).
 */
const OLD = 'taku-masendeke-site'

interface Profile {
  name: string
  title: string
  location: string
  bio: string
  seeking?: string
  cvUrl?: string
  contact: { linkedin?: string; github?: string }
  seo: {
    description: string
    alternateNames: string[]
    knowsAbout: string[]
    affiliation: { name: string; url?: string }
    alumniOf: { name: string; locality: string; country: string }[]
    googleSiteVerification?: string
  }
}
interface Projects { projects: { title: string; summary: string }[] }
interface Philosophy {
  lede: string
  updated: string
  thesis: string
  essay: { title: string; body: string[] }[]
}

/** What a page says about itself. */
interface Page {
  url: string
  title: string
  /** The title of its card in a chat, where the site's name stands beside it. */
  card: string
  description: string
  image: string
  imageAlt: string
  graph: object[]
  /** Tags of this page alone. */
  extra?: string
}

const read = <T,>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const real = (s?: string) => !!s && !s.includes('TODO')

export function seo(site: string, base: string): Plugin {
  const profile = read<Profile>('./src/data/profile.json')
  const { projects } = read<Projects>('./src/data/projects.json')
  const worldview = read<Philosophy>('./src/data/philosophy.json')
  const { seo: s } = profile
  const city = profile.location.split(',')[0].trim()
  const title = siteTitle(profile)
  const sameAs = [profile.contact.linkedin, profile.contact.github].filter(real) as string[]
  const today = new Date().toISOString().slice(0, 10)

  const person = {
    '@type': 'Person',
    '@id': `${site}#person`,
    name: profile.name,
    alternateName: s.alternateNames,
    givenName: profile.name.split(' ')[0],
    additionalName: profile.name.split(' ').slice(1, -1).join(' ') || undefined,
    familyName: profile.name.split(' ').at(-1),
    jobTitle: profile.title,
    description: s.description,
    url: site,
    image: `${site}media/portrait.jpg`,
    address: { '@type': 'PostalAddress', addressLocality: city, addressCountry: 'ZA' },
    affiliation: { '@type': 'CollegeOrUniversity', ...s.affiliation },
    alumniOf: s.alumniOf.map((a) => ({
      '@type': 'EducationalOrganization',
      name: a.name,
      address: { '@type': 'PostalAddress', addressLocality: a.locality, addressCountry: a.country },
    })),
    knowsAbout: s.knowsAbout,
    sameAs,
  }
  const home: Page = {
    url: site,
    title,
    card: `${profile.name} — ${profile.title}`,
    description: s.description,
    image: `${site}og.jpg`,
    imageAlt: `Portrait of ${profile.name} as a lit point cloud, his name set across it`,
    extra: s.googleSiteVerification && `<meta name="google-site-verification" content="${esc(s.googleSiteVerification)}" />`,
    graph: [
      { '@type': 'WebSite', '@id': `${site}#website`, url: site, name: profile.name, alternateName: s.alternateNames, inLanguage: 'en', publisher: { '@id': `${site}#person` } },
      { '@type': 'ProfilePage', '@id': `${site}#profile`, url: site, name: title, isPartOf: { '@id': `${site}#website` }, mainEntity: { '@id': `${site}#person` }, dateModified: today },
      person,
    ],
  }
  const view: Page = {
    url: site + WORLDVIEW_PATH,
    title: worldviewTitle(profile),
    card: worldviewTitle(profile),
    description: worldview.lede,
    image: `${site}og-worldview.jpg`,
    imageAlt: `${profile.name} in profile as a psychedelic poster, bands of colour flowing out from the head`,
    graph: [
      {
        '@type': 'WebPage',
        '@id': `${site + WORLDVIEW_PATH}#webpage`,
        url: site + WORLDVIEW_PATH,
        name: worldviewTitle(profile),
        description: worldview.lede,
        inLanguage: 'en',
        isPartOf: { '@type': 'WebSite', '@id': `${site}#website`, url: site, name: profile.name },
        author: { '@type': 'Person', '@id': `${site}#person`, name: profile.name, url: site },
        dateModified: worldview.updated,
      },
    ],
  }

  const head = (p: Page) =>
    [
      `<title>${esc(p.title)}</title>`,
      `<meta name="description" content="${esc(p.description)}" />`,
      `<meta name="author" content="${esc(profile.name)}" />`,
      // No thumbnail beside the result in Google (the owner's call); og:image still gives chats a preview.
      `<meta name="robots" content="index, follow, max-image-preview:none" />`,
      p.extra,
      `<link rel="canonical" href="${p.url}" />`,
      `<meta property="og:type" content="website" />`,
      `<meta property="og:site_name" content="${esc(profile.name)}" />`,
      `<meta property="og:locale" content="en_ZA" />`,
      `<meta property="og:url" content="${p.url}" />`,
      `<meta property="og:title" content="${esc(p.card)}" />`,
      `<meta property="og:description" content="${esc(p.description)}" />`,
      `<meta property="og:image" content="${p.image}" />`,
      `<meta property="og:image:type" content="image/jpeg" />`,
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
      `<meta property="og:image:alt" content="${esc(p.imageAlt)}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${esc(p.card)}" />`,
      `<meta name="twitter:description" content="${esc(p.description)}" />`,
      `<meta name="twitter:image" content="${p.image}" />`,
      `<meta name="twitter:image:alt" content="${esc(p.imageAlt)}" />`,
      // `<` is escaped so no string in the data can close the script element.
      `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.graph }).replace(/</g, '\\u003c')}</script>`,
    ]
      .filter(Boolean)
      .join('\n    ')

  const links = [
    `<li><a href="${base}${WORLDVIEW_PATH}">Worldview</a></li>`,
    real(profile.cvUrl) && `<li><a href="${base}${profile.cvUrl}">Curriculum vitae (PDF)</a></li>`,
    real(profile.contact.linkedin) && `<li><a href="${profile.contact.linkedin}">LinkedIn</a></li>`,
    real(profile.contact.github) && `<li><a href="${profile.contact.github}">GitHub</a></li>`,
  ].filter(Boolean)
  const shell = `<main id="shell">
        <p class="eyebrow">${esc(`${profile.title} — ${city}`)}</p>
        <h1>${esc(profile.name)}</h1>
        <p>${esc(profile.bio)}</p>${profile.seeking ? `\n        <p>${esc(profile.seeking)}</p>` : ''}
        <h2>Projects</h2>
        <ul>${projects
          .filter((p) => real(p.title) && real(p.summary))
          .map((p) => `\n          <li><strong>${esc(p.title)}</strong> — ${esc(p.summary)}</li>`)
          .join('')}
        </ul>
        <ul class="links">${links.map((l) => `\n          ${l}`).join('')}
        </ul>
      </main>`
  const viewShell = `<main id="shell">
        <p class="eyebrow">${esc(profile.name)}</p>
        <h1>Worldview</h1>
        <p>${esc(worldview.lede)}</p>${worldview.essay.map((e) => `\n        <h2>${esc(e.title)}</h2>${e.body.map((t) => `\n        <p>${esc(t)}</p>`).join('')}`).join('')}
        <h2>Synthesis</h2>
        <p>${esc(worldview.thesis)}</p>
        <ul class="links">
          <li><a href="${base}">${esc(title)}</a></li>
        </ul>
      </main>`

  const root = base === '/'
  const forward = `<script>
      // The site's old address (OLD in vite.seo.ts): on to the same place at the root.
      if (/^\\/${OLD}(\\/|$)/.test(location.pathname)) location.replace((location.pathname.slice(${OLD.length + 1}) || '/') + location.search + location.hash)
    </script>`

  return {
    name: 'site-seo',
    transformIndexHtml(html, { originalUrl = '' }) {
      // The dev server renders each address as it is asked for; a build renders the home page here.
      const own = `${originalUrl.split(/[?#]/)[0]}/`.startsWith(base + WORLDVIEW_PATH)
      const page = html.replace('<!--seo-->', () => head(own ? view : home)).replace('<!--shell-->', () => (own ? viewShell : shell))
      return root ? page.replace(/<meta charset[^>]*>/, (m) => `${m}\n    ${forward}`) : page
    },
    writeBundle({ dir }) {
      if (!dir) return
      const write = (folder: string, html: string) => {
        mkdirSync(join(dir, folder), { recursive: true })
        writeFileSync(join(dir, folder, 'index.html'), html)
      }
      const built = readFileSync(join(dir, 'index.html'), 'utf8')
      const swap = (html: string, from: string, to: string) => {
        if (!html.includes(from)) throw new Error('vite.seo.ts: the home page was changed after its head was written, so Worldview’s page cannot be made from it')
        return html.replace(from, () => to)
      }
      write(WORLDVIEW_PATH, swap(swap(built, head(home), head(view)), shell, viewShell))
      if (root) write(OLD, built)
    },
    generateBundle() {
      // Google Images stays off the plain portrait behind Life's frosted cover (the owner's call); the page still uses it.
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nUser-agent: Googlebot-Image\nDisallow: ${base}media/portrait.jpg\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`,
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${home.url}</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n  <url>\n    <loc>${view.url}</loc>\n    <lastmod>${worldview.updated}</lastmod>\n  </url>\n</urlset>\n`,
      })
    },
  }
}
