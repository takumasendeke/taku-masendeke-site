import { useCallback, useEffect, useState } from 'react'
import { stream, wiki } from '../data'

export const MODES = ['engineer', 'life', 'worldview'] as const
export type Mode = (typeof MODES)[number]

/**
 * What used to be on the Engineer page and now lives on Life (Dec 2026): Sport, the Life story and
 * the Stream, with their chapters and plates. Old links to them (`#/engineer/sport`, a shared
 * `#/engineer/plate-s01`) land on Life instead.
 */
const LIFE = new Set(['life-contents', 'sport', 'archive', 'stream', ...wiki.chapters.map((c) => c.id), ...stream.entries.map((e) => `plate-${e.id}`)])

/** The old Worldview essays (before Dec 2026's matrix) and where their subjects now sit. */
const ESSAYS: Record<string, string> = { atheism: 'wv-truth', 'anti-natalism': 'wv-ethics', principles: 'synthesis' }

/** "#/life/archive" → mode + in-page anchor. Hash routing works on GitHub Pages as-is. */
function parse(): { mode: Mode; anchor?: string } {
  const [m, a] = location.hash.replace(/^#\/?/, '').split('/')
  const anchor = a || undefined
  const mode: Mode = m === 'worldview' || m === 'life' ? m : 'engineer'
  if (mode === 'engineer' && anchor && LIFE.has(anchor)) {
    history.replaceState(null, '', `#/life/${anchor}`)
    return { mode: 'life', anchor }
  }
  if (mode === 'worldview' && anchor && ESSAYS[anchor]) {
    history.replaceState(null, '', `#/worldview/${ESSAYS[anchor]}`)
    return { mode, anchor: ESSAYS[anchor] }
  }
  return { mode, anchor }
}

export function useHashRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((mode: Mode, anchor?: string) => {
    const next = `#/${mode}${anchor ? `/${anchor}` : ''}`
    if (location.hash !== next) location.hash = next
    else setRoute({ mode, anchor })
  }, [])
  return { ...route, go }
}
