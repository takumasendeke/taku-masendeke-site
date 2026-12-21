import Lenis from 'lenis'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

const Ctx = createContext<Lenis | null>(null)
export const useLenis = () => useContext(Ctx)

/** Weighted inertial scroll. Lenis drives native scroll, so motion's useScroll keeps working. */
export function LenisProvider({ children }: { children: ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const l = new Lenis({ duration: 1.35, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true })
    let raf = requestAnimationFrame(function loop(t) {
      l.raf(t)
      raf = requestAnimationFrame(loop)
    })
    setLenis(l)
    return () => {
      cancelAnimationFrame(raf)
      l.destroy()
    }
  }, [])
  return <Ctx.Provider value={lenis}>{children}</Ctx.Provider>
}

/** Scroll to an element id, through Lenis when active. */
export function scrollToId(lenis: Lenis | null, id: string, immediate = false) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) {
    // Lenis measures the page on a 250 ms debounce: a page that has just grown (a lazy route like
    // Life arriving under a deep link) would still have its old scroll limit, and the target
    // would be clamped to it (to the top). Measure now.
    lenis.resize()
    lenis.scrollTo(el, { duration: immediate ? 0 : 1.6, immediate, force: true }) // force: a dossier opened by the same link has stopped Lenis
  } else el.scrollIntoView({ behavior: immediate ? 'auto' : 'smooth' })
}
