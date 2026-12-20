import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

/**
 * Scroll rig for the easter egg, loaded lazily with the scene (keeps GSAP off the initial bundle).
 * Lenis drives native scroll, so ScrollTrigger sees real scroll positions; we still forward
 * Lenis's own scroll event so triggers update on the same frame Lenis moves.
 */

function syncLenis(lenis: Lenis | null) {
  if (!lenis) return () => {}
  const update = () => ScrollTrigger.update()
  lenis.on('scroll', update)
  return () => lenis.off('scroll', update)
}

/**
 * Arming state: true while the bottom of `footer` sits at (or past) the bottom of the viewport,
 * i.e. the visitor has reached the very end of "Let's talk". The overscroll gate only counts
 * intent while armed.
 */
export function createArming(footer: HTMLElement, lenis: Lenis | null, onChange: (armed: boolean) => void) {
  const unsync = syncLenis(lenis)
  const st = ScrollTrigger.create({
    trigger: footer,
    start: 'bottom bottom+=4', // the footer's end within 4px of the viewport's bottom edge
    end: 'bottom top',
    invalidateOnRefresh: true,
    onToggle: (self) => onChange(self.isActive),
  })
  onChange(st.isActive)
  // The page above keeps changing height (images, accordions, the Stream gallery), which
  // ScrollTrigger does not notice by itself: re-measure when the document resizes.
  let timer = 0
  const ro = new ResizeObserver(() => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
  })
  ro.observe(document.body)
  return () => {
    ro.disconnect()
    window.clearTimeout(timer)
    st.kill()
    unsync()
  }
}

/**
 * The pinned takeover: the stage is ~360vh tall with a sticky 100vh viewport inside, and
 * this maps its scroll range to t ∈ [0, 1], scrubbed (0.8 s catch-up) so the choreography
 * glides. Velocity comes from the trigger itself (px/s).
 */
export function createScrollRig(opts: {
  stage: HTMLElement
  lenis: Lenis | null
  onProgress: (t: number) => void
  onVelocity: (pxPerSecond: number) => void
}) {
  const unsync = syncLenis(opts.lenis)
  const proxy = { t: 0 }
  const tween = gsap.to(proxy, {
    t: 1,
    ease: 'none',
    onUpdate: () => opts.onProgress(proxy.t),
    scrollTrigger: {
      trigger: opts.stage,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.8,
      invalidateOnRefresh: true,
      onUpdate: (self) => opts.onVelocity(self.getVelocity()),
    },
  })
  ScrollTrigger.refresh()
  return () => {
    tween.scrollTrigger?.kill()
    tween.kill()
    unsync()
  }
}

export function refreshTriggers() {
  ScrollTrigger.refresh()
}
