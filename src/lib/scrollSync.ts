import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type Lenis from 'lenis'

/**
 * Shared ScrollTrigger plumbing for the two lazy GSAP users (the cover shatter and the easter
 * egg). Only lazy chunks import this file, so GSAP stays off the initial bundle.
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

/**
 * The page keeps changing height (images, accordions, the Stream gallery, the layout settling),
 * which ScrollTrigger does not notice by itself: re-measure every trigger, debounced, whenever
 * the document resizes. Shared by every caller.
 */
export function watchLayout() {
  if (watchers++ === 0) {
    ro = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
    })
    ro.observe(document.body)
  }
  let done = false
  return () => {
    if (done) return
    done = true
    if (--watchers === 0) {
      ro?.disconnect()
      ro = null
      window.clearTimeout(timer)
    }
  }
}
