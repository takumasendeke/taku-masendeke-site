import { type MouseEvent, useCallback, useEffect, useState } from 'react'
import { projects, stream, wiki } from '../data'
import { projectPath, WORLDVIEW_PATH } from './pages'

export const MODES = ['engineer', 'life', 'worldview'] as const
export type Mode = (typeof MODES)[number]
export interface Route {
  mode: Mode
  /** A part of the page, or `project-<id>`: that project's own page. */
  anchor?: string
  /** The project whose page was just left. */
  from?: string
}

/**
 * What used to be on the Engineer page and now lives on Life (Dec 2026): Sport, the Life story and
 * the Stream, with their chapters and plates. Old links to them (`#/engineer/sport`, a shared
 * `#/engineer/plate-s01`) land on Life instead.
 */
const LIFE = new Set(['life-contents', 'sport', 'archive', 'stream', ...wiki.chapters.map((c) => c.id), ...stream.entries.map((e) => `plate-${e.id}`)])

/** The old Worldview essays (before Dec 2026's matrix) and where their subjects now sit. */
const ESSAYS: Record<string, string> = { atheism: 'god-and-meat', 'anti-natalism': 'nobody-asked-to-be-born', principles: 'synthesis' }

const HOME = import.meta.env.BASE_URL
const WORLDVIEW = HOME + WORLDVIEW_PATH
/** The RF projects have a page each: `project-yagi-array` → /projects/yagi-array/. */
const PROJECTS = new Map(projects.projects.map((p) => [`project-${p.id}`, HOME + projectPath(p.id)]))

/** The project whose page the route is, if it is one. */
export const projectOf = ({ mode, anchor }: Route) => (mode === 'engineer' ? projects.projects.find((p) => `project-${p.id}` === anchor) : undefined)

/**
 * The address of a page, or of a part of it. Engineer and Life share the home page and sit in its
 * hash (`/#/life/archive`). Worldview and each project have addresses of their own (Worldview's
 * with plain anchors, `/worldview/#matrix`): link previews ignore everything after a #.
 */
export const hrefOf = (mode: Mode, anchor = '') => (mode === 'worldview' ? WORLDVIEW + (anchor && `#${anchor}`) : (PROJECTS.get(anchor) ?? `${HOME}#/${mode}${anchor && `/${anchor}`}`))

/** The click on a real link inside the site: a plain one is the app's, one for a new tab or window the browser's. */
export const follow = (go: () => void) => (e: MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  go()
}

/** The address → page + part. An older form of an address is rewritten in place; a plain `#id` on the home page is no route (undefined). */
function parse(): Route | undefined {
  const { pathname, hash } = location
  const at = (mode: Mode, anchor?: string): Route => {
    const href = hrefOf(mode, anchor)
    if (pathname + hash !== href) history.replaceState(history.state, '', href)
    return { mode, anchor }
  }
  const worldview = (anchor?: string) => at('worldview', (anchor && ESSAYS[anchor]) || anchor)

  // A route in the hash wins wherever it stands, so every link from before /worldview/ and /projects/ still works.
  const [, m, a] = /^#\/?(engineer|life|worldview)(?:\/([^/]*))?(?:\/|$)/.exec(hash) ?? []
  const anchor = a || undefined
  if (m === 'worldview') return worldview(anchor)
  if (m === 'life' || (anchor && LIFE.has(anchor))) return at('life', anchor)
  if (m) return at('engineer', anchor)
  if (`${pathname}/`.startsWith(WORLDVIEW)) return worldview(hash.slice(1) || undefined)
  const project = [...PROJECTS].find(([, href]) => `${pathname}/`.startsWith(href))
  if (project) return at('engineer', project[0])
  return hash.length > 1 ? undefined : { mode: 'engineer' }
}

export function useHashRoute() {
  const [route, setRoute] = useState<Route>(() => parse() ?? { mode: 'engineer' })
  useEffect(() => {
    const on = () => {
      const r = parse()
      if (r) setRoute((last) => ({ ...r, from: projectOf(last)?.id }))
    }
    addEventListener('popstate', on)
    addEventListener('hashchange', on)
    return () => {
      removeEventListener('popstate', on)
      removeEventListener('hashchange', on)
    }
  }, [])
  /** Always a new route object, so following the same link twice scrolls there twice. */
  const go = useCallback((mode: Mode, anchor?: string) => {
    const href = hrefOf(mode, anchor)
    if (location.pathname + location.hash !== href) history.pushState(null, '', href)
    setRoute((last) => ({ mode, anchor, from: projectOf(last)?.id }))
  }, [])
  return { route, go }
}
