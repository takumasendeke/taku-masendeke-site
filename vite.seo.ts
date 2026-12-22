import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Search and link-preview metadata, written into index.html at build time from the site's own
 * data (src/data/profile.json and projects.json), so every fact lives in one place:
 *
 *  - title, description, canonical, Open Graph and Twitter card tags, with absolute URLs
 *  - JSON-LD: WebSite, ProfilePage and Person (alternate names, links, school, skills)
 *  - Search Console's verification tag (profile.json, seo.googleSiteVerification)
 *  - a plain copy of the essentials inside #root, for crawlers and readers without JavaScript;
 *    React replaces it on its first render, and it only fades in if that render is slow
 *  - robots.txt and sitemap.xml
 *  - once the site is served from the root of its host, a forwarder for its old address (OLD)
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

const read = <T,>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const real = (s?: string) => !!s && !s.includes('TODO')

export function seo(site: string, base: string): Plugin {
  const profile = read<Profile>('./src/data/profile.json')
  const { projects } = read<Projects>('./src/data/projects.json')
  const { seo: s } = profile
  const city = profile.location.split(',')[0].trim()
  const title = `${profile.name} — ${profile.title}, ${city}`
  const image = `${site}og.jpg`
  const imageAlt = `Portrait of ${profile.name} as a lit point cloud, his name set across it`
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
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${site}#website`, url: site, name: profile.name, alternateName: s.alternateNames, inLanguage: 'en', publisher: { '@id': `${site}#person` } },
      { '@type': 'ProfilePage', '@id': `${site}#profile`, url: site, name: title, isPartOf: { '@id': `${site}#website` }, mainEntity: { '@id': `${site}#person` }, dateModified: today },
      person,
    ],
  }
  // `<` is escaped so no string in the data can close the script element.
  const jsonLd = JSON.stringify(graph).replace(/</g, '\\u003c')

  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(s.description)}" />`,
    `<meta name="author" content="${esc(profile.name)}" />`,
    // No thumbnail beside the result in Google (the owner's call); og:image still gives chats a preview.
    `<meta name="robots" content="index, follow, max-image-preview:none" />`,
    s.googleSiteVerification ? `<meta name="google-site-verification" content="${esc(s.googleSiteVerification)}" />` : '',
    `<link rel="canonical" href="${site}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(profile.name)}" />`,
    `<meta property="og:locale" content="en_ZA" />`,
    `<meta property="og:url" content="${site}" />`,
    `<meta property="og:title" content="${esc(`${profile.name} — ${profile.title}`)}" />`,
    `<meta property="og:description" content="${esc(s.description)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(`${profile.name} — ${profile.title}`)}" />`,
    `<meta name="twitter:description" content="${esc(s.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${esc(imageAlt)}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ')

  const links = [
    real(profile.cvUrl) && `<li><a href="${base}${profile.cvUrl}">Curriculum vitae (PDF)</a></li>`,
    real(profile.contact.linkedin) && `<li><a href="${profile.contact.linkedin}">LinkedIn</a></li>`,
    real(profile.contact.github) && `<li><a href="${profile.contact.github}">GitHub</a></li>`,
  ].filter(Boolean)
  const shell = `<main id="shell">
        <p class="eyebrow">${esc(`${profile.title} — ${city}`)}</p>
        <h1>${esc(profile.name)}</h1>
        <p>${esc(profile.bio)}</p>
        <h2>Projects</h2>
        <ul>${projects
          .filter((p) => real(p.title) && real(p.summary))
          .map((p) => `\n          <li><strong>${esc(p.title)}</strong> — ${esc(p.summary)}</li>`)
          .join('')}
        </ul>
        <ul class="links">${links.map((l) => `\n          ${l}`).join('')}
        </ul>
      </main>`

  const root = base === '/'
  const forward = `<script>
      // The site's old address (OLD in vite.seo.ts): on to the same place at the root.
      if (/^\\/${OLD}(\\/|$)/.test(location.pathname)) location.replace((location.pathname.slice(${OLD.length + 1}) || '/') + location.search + location.hash)
    </script>`

  return {
    name: 'site-seo',
    transformIndexHtml(html) {
      const page = html.replace('<!--seo-->', meta).replace('<!--shell-->', shell)
      return root ? page.replace(/<meta charset[^>]*>/, (m) => `${m}\n    ${forward}`) : page
    },
    writeBundle(options) {
      if (!root || !options.dir) return
      mkdirSync(join(options.dir, OLD), { recursive: true })
      writeFileSync(join(options.dir, OLD, 'index.html'), readFileSync(join(options.dir, 'index.html')))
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
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${site}</loc>\n    <lastmod>${today}</lastmod>\n  </url>\n</urlset>\n`,
      })
    },
  }
}
