import { useCallback, useEffect, useState } from 'react'
import { stream, wiki } from '../data'
import { WORLDVIEW_PATH } from './pages'

export const MODES = ['engineer', 'life', 'worldview'] as const
export type Mode = (typeof MODES)[number]
export interface Route {
  mode: Mode
  anchor?: string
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

/**
 * The address of a page, or of a part of it. Engineer and Life share the home page and sit in its
 * hash (`/#/life/archive`). Worldview has an address of its own with plain anchors
 * (`/worldview/#matrix`): link previews ignore everything after a #.
 */
export const hrefOf = (mode: Mode, anchor = '') => (mode === 'worldview' ? WORLDVIEW + (anchor && `#${anchor}`) : `${HOME}#/${mode}${anchor && `/${anchor}`}`)

/** The address → page + part. An older form of an address is rewritten in place; a plain `#id` on the home page is no route (undefined). */
function parse(): Route | undefined {
  const { pathname, hash } = location
  const at = (mode: Mode, anchor?: string): Route => {
    const href = hrefOf(mode, anchor)
    if (pathname + hash !== href) history.replaceState(history.state, '', href)
    return { mode, anchor }
  }
  const worldview = (anchor?: string) => at('worldview', (anchor && ESSAYS[anchor]) || anchor)

  // A route in the hash wins wherever it stands, so every link from before /worldview/ still works.
  const [, m, a] = /^#\/?(engineer|life|worldview)(?:\/([^/]*))?(?:\/|$)/.exec(hash) ?? []
  const anchor = a || undefined
  if (m === 'worldview') return worldview(anchor)
  if (m === 'life' || (anchor && LIFE.has(anchor))) return at('life', anchor)
  if (m) return at('engineer', anchor)
  if (`${pathname}/`.startsWith(WORLDVIEW)) return worldview(hash.slice(1) || undefined)
  return hash.length > 1 ? undefined : { mode: 'engineer' }
}

export function useHashRoute() {
  const [route, setRoute] = useState<Route>(() => parse() ?? { mode: 'engineer' })
  useEffect(() => {
    const on = () => {
      const r = parse()
      if (r) setRoute(r)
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
    setRoute({ mode, anchor })
  }, [])
  return { route, go }
}
