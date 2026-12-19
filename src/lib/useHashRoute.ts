import { useCallback, useEffect, useState } from 'react'

export const MODES = ['engineer', 'worldview'] as const
export type Mode = (typeof MODES)[number]

/** "#/engineer/archive" → mode + in-page anchor. Hash routing works on GitHub Pages as-is. */
function parse(): { mode: Mode; anchor?: string } {
  const [m, anchor] = location.hash.replace(/^#\/?/, '').split('/')
  return { mode: m === 'worldview' ? 'worldview' : 'engineer', anchor: anchor || undefined }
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
