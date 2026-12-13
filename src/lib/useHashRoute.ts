import { useCallback, useEffect, useState } from 'react'

export const VIEWS = ['overview', 'stream', 'engineering', 'archive', 'worldview'] as const
export type View = (typeof VIEWS)[number]

function parse(): { view: View; anchor?: string } {
  const [v, anchor] = location.hash.replace(/^#\/?/, '').split('/')
  return { view: (VIEWS as readonly string[]).includes(v) ? (v as View) : 'overview', anchor }
}

/** Hash routing — works on GitHub Pages with no server rewrites. */
export function useHashRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const go = useCallback((view: View, anchor?: string) => {
    const next = `#/${view}${anchor ? `/${anchor}` : ''}`
    if (location.hash !== next) location.hash = next
    else setRoute(parse())
  }, [])
  return { ...route, go }
}
