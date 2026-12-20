import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type Lenis from 'lenis'
import { LAYOUT_SETTLE } from './media'

/**
 * ScrollTrigger plumbing for the cover shatter. Only lazy chunks import this file, so GSAP
 * stays off the initial bundle.
 */

gsap.registerPlugin(ScrollTrigger)

const synced = new Map<Lenis, number>()
const update = () => ScrollTrigger.update()

/**
 * Lenis drives native scroll, so ScrollTrigger sees real positions; forwarding Lenis's own scroll
 * event lets triggers update on the same frame Lenis moves. Once per Lenis, however many ask.
 */
export function syncLenis(lenis: Lenis | null) {
  if (!lenis) return () => {}
  const n = synced.get(lenis) ?? 0
  if (n === 0) lenis.on('scroll', update)
  synced.set(lenis, n + 1)
  let done = false
  return () => {
    if (done) return
    done = true
    const m = (synced.get(lenis) ?? 1) - 1
    if (m > 0) synced.set(lenis, m)
    else {
      lenis.off('scroll', update)
      synced.delete(lenis)
    }
  }
}

let watchers = 0
let ro: ResizeObserver | null = null
let timer = 0

const refreshSoon = () => {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
}

/**
 * The page keeps changing (images decoding, accordions, the Stream gallery, fonts, the layout
 * settling), which ScrollTrigger does not notice by itself: re-measure every trigger, debounced,
 * whenever the document resizes, a photograph reports in (`settleLayout` from `Photo`), the
 * window finishes loading or the fonts are ready. Shared by every caller.
 */
export function watchLayout() {
  if (watchers++ === 0) {
    ro = new ResizeObserver(refreshSoon)
    ro.observe(document.body)
    window.addEventListener(LAYOUT_SETTLE, refreshSoon)
    window.addEventListener('load', refreshSoon)
    void document.fonts?.ready.then(() => {
      if (watchers > 0) refreshSoon()
    })
  }
  let done = false
  return () => {
    if (done) return
    done = true
    if (--watchers === 0) {
      ro?.disconnect()
      ro = null
      window.removeEventListener(LAYOUT_SETTLE, refreshSoon)
      window.removeEventListener('load', refreshSoon)
      window.clearTimeout(timer)
    }
  }
}
