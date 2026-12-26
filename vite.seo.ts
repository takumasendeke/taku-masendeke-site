import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { finished } from './src/data/finished.ts'
import { projectPath, projectTitle, siteTitle, WORLDVIEW_PATH, worldviewTitle } from './src/lib/pages.ts'

/**
 * Search and link-preview metadata, written into the pages at build time from the site's own data
 * (src/data/profile.json, projects.json and philosophy.json), so every fact lives in one place.
 * The home page (Engineer and Life) is index.html; Worldview (/worldview/) and each RF project
 * (/projects/<id>/) have a file of their own, the same app under its own head, since link previews
 * ignore everything after a #. Each page gets:
 *
 *  - title, description, canonical, Open Graph and Twitter card tags, with absolute URLs
 *  - JSON-LD: WebSite, ProfilePage and Person (alternate names, links, school, skills) on the home
 *    page, WebPage on Worldview, WebPage with the project and its breadcrumb on a project's page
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
interface Project {
  id: string
  title: string
  year: string
  summary: string
  description: string
  stack: string[]
  art: keyof typeof DRAWN
  how: { title: string; body: string; math?: string }[]
  specs: { label: string; value: string }[]
  tags: string[]
}
interface Projects { updated: string; projects: Project[] }
interface Philosophy {
  lede: string
  updated: string
  thesis: string
  essay: { title: string; body: string[] }[]
}

/** What each project's drawing (src/components/ProjectArt.tsx) shows, for the alt text of its preview. */
const DRAWN = {
  yagi: 'a line drawing of the five-element antenna and its beam',
  match: 'a Smith chart with a load brought to the centre',
  line: 'a standing wave along a transmission line',
  tworay: 'the direct ray and the ground-reflected ray between two antennas',
}

/** What a page says about itself. */
interface Page {
  /** Its folder under the site's address, with a trailing slash; empty for the home page. */
  path: string
  url: string
  /** YYYY-MM-DD, for the sitemap. */
  updated: string
  title: string
  /** The title of its card in a chat, where the site's name stands beside it. */
  card: string
  description: string
  image: string
  imageAlt: string
  graph: object[]
  /** Tags of this page alone. */
  extra?: string
  /** The plain copy inside #root. */
  shell: string
}

/** A data file, without what the owner still has to supply. */
const read = <T,>(path: string) => finished<T>(JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')))

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function seo(site: string, base: string): Plugin {
  const profile = read<Profile>('./src/data/profile.json')
  const { projects, updated } = read<Projects>('./src/data/projects.json')
  const worldview = read<Philosophy>('./src/data/philosophy.json')
  const { seo: s } = profile
  const city = profile.location.split(',')[0].trim()
  const title = siteTitle(profile)
  const sameAs = [profile.contact.linkedin, profile.contact.github].filter(Boolean) as string[]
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
  const links = [
    `<li><a href="${base}${WORLDVIEW_PATH}">Worldview</a></li>`,
    profile.cvUrl && `<li><a href="${base}${profile.cvUrl}">Curriculum vitae (PDF)</a></li>`,
    profile.contact.linkedin && `<li><a href="${profile.contact.linkedin}">LinkedIn</a></li>`,
    profile.contact.github && `<li><a href="${profile.contact.github}">GitHub</a></li>`,
  ].filter(Boolean)
  const toProject = (p: Project) => `<a href="${base}${projectPath(p.id)}">${esc(p.title)}</a>`
  const shell = `<main id="shell">
        <p class="eyebrow">${esc(`${profile.title} — ${city}`)}</p>
        <h1>${esc(profile.name)}</h1>
        <p>${esc(profile.bio)}</p>${profile.seeking ? `\n        <p>${esc(profile.seeking)}</p>` : ''}
        <h2>Projects</h2>
        <ul>${projects.map((p) => `\n          <li>${toProject(p)} — ${esc(p.summary)}</li>`).join('')}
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
  const projectShell = (p: Project) => `<main id="shell">
        <p class="eyebrow">${esc(`RF project — ${p.stack.join(', ')}, ${p.year}`)}</p>
        <h1>${esc(p.title)}</h1>
        <p>${esc(p.summary)}</p>${p.description && `\n        <p>${esc(p.description)}</p>`}
        <h2>At a glance</h2>
        <ul>${p.specs.map((r) => `\n          <li><strong>${esc(r.label)}:</strong> ${esc(r.value)}</li>`).join('')}
        </ul>
        <h2>How it works</h2>${p.how.map((h) => `\n        <p><strong>${esc(h.title)}.</strong> ${esc(h.body)}${h.math ? ` ${esc(h.math)}` : ''}</p>`).join('')}
        <h2>More</h2>
        <ul class="links">
          <li><a href="${base}">${esc(title)}</a></li>${projects.filter((x) => x !== p).map((x) => `\n          <li>${toProject(x)}</li>`).join('')}
        </ul>
      </main>`

  const home: Page = {
    path: '',
    url: site,
    updated: today,
    title,
    card: `${profile.name} — ${profile.title}`,
    description: s.description,
    image: `${site}og.jpg`,
    imageAlt: `${profile.name}, ${profile.title}: a portrait as a lit point cloud with the name set across it`,
    extra: s.googleSiteVerification && `<meta name="google-site-verification" content="${esc(s.googleSiteVerification)}" />`,
    graph: [
      { '@type': 'WebSite', '@id': `${site}#website`, url: site, name: profile.name, alternateName: s.alternateNames, inLanguage: 'en', publisher: { '@id': `${site}#person` } },
      { '@type': 'ProfilePage', '@id': `${site}#profile`, url: site, name: title, isPartOf: { '@id': `${site}#website` }, mainEntity: { '@id': `${site}#person` }, dateModified: today },
      person,
    ],
    shell,
  }
  /** Every page but the home page names the site and its owner by reference, with enough to stand alone. */
  const partOf = {
    inLanguage: 'en',
    isPartOf: { '@type': 'WebSite', '@id': `${site}#website`, url: site, name: profile.name },
    author: { '@type': 'Person', '@id': `${site}#person`, name: profile.name, url: site },
  }
  const view: Page = {
    path: WORLDVIEW_PATH,
    url: site + WORLDVIEW_PATH,
    updated: worldview.updated,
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
        ...partOf,
        dateModified: worldview.updated,
      },
    ],
    shell: viewShell,
  }
  const projectPage = (p: Project): Page => {
    const path = projectPath(p.id)
    const url = site + path
    return {
      path,
      url,
      updated,
      title: projectTitle(p.title, profile),
      card: p.title,
      description: p.summary,
      image: `${site}og-${p.id}.jpg`,
      imageAlt: `${p.title}, an RF project by ${profile.name}: ${DRAWN[p.art]}`,
      graph: [
        {
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: projectTitle(p.title, profile),
          description: p.summary,
          ...partOf,
          dateModified: updated,
          breadcrumb: { '@id': `${url}#breadcrumb` },
          mainEntity: { '@type': 'CreativeWork', name: p.title, description: p.summary, creator: { '@id': `${site}#person` }, dateCreated: p.year, keywords: p.tags.join(', ') },
        },
        {
          '@type': 'BreadcrumbList',
          '@id': `${url}#breadcrumb`,
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: profile.name, item: site },
            { '@type': 'ListItem', position: 2, name: p.title, item: url },
          ],
        },
      ],
      shell: projectShell(p),
    }
  }
  /** The pages with a file of their own, beside the home page. */
  const pages = [view, ...projects.map(projectPage)]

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

  const root = base === '/'
  const forward = `<script>
      // The site's old address (OLD in vite.seo.ts): on to the same place at the root.
      if (/^\\/${OLD}(\\/|$)/.test(location.pathname)) location.replace((location.pathname.slice(${OLD.length + 1}) || '/') + location.search + location.hash)
    </script>`

  return {
    name: 'site-seo',
    transformIndexHtml(html, { originalUrl = '' }) {
      // The dev server renders each address as it is asked for; a build renders the home page here.
      const page = pages.find((p) => `${originalUrl.split(/[?#]/)[0]}/`.startsWith(base + p.path)) ?? home
      const out = html.replace('<!--seo-->', () => head(page)).replace('<!--shell-->', () => page.shell)
      return root ? out.replace(/<meta charset[^>]*>/, (m) => `${m}\n    ${forward}`) : out
    },
    writeBundle({ dir }) {
      if (!dir) return
      const write = (folder: string, html: string) => {
        mkdirSync(join(dir, folder), { recursive: true })
        writeFileSync(join(dir, folder, 'index.html'), html)
      }
      const built = readFileSync(join(dir, 'index.html'), 'utf8')
      const swap = (html: string, from: string, to: string) => {
        if (!html.includes(from)) throw new Error('vite.seo.ts: the home page was changed after its head was written, so the other pages cannot be made from it')
        return html.replace(from, () => to)
      }
      for (const p of pages) write(p.path, swap(swap(built, head(home), head(p)), shell, p.shell))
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
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[home, ...pages].map((p) => `  <url>\n    <loc>${p.url}</loc>\n    <lastmod>${p.updated}</lastmod>\n  </url>\n`).join('')}</urlset>\n`,
      })
    },
  }
}
