import { gsap } from 'gsap'
import type Lenis from 'lenis'
import { syncLenis, watchLayout } from '../lib/scrollSync'

/**
 * The cover transition's progress: 0 when the stage's top meets the viewport's top, 1 when its
 * bottom meets the viewport's bottom, scrubbed (0.6 s catch-up) so the shards glide.
 *
 * The stage pins its viewport with CSS `position: sticky` rather than ScrollTrigger's `pin`,
 * so there is no pin-spacer in the layout (and nothing for React to fight over); the effect is
 * the same, and ScrollTrigger only measures.
 */
export function createCoverScrub(stage: HTMLElement, lenis: Lenis | null, onProgress: (p: number) => void) {
  const unsync = syncLenis(lenis)
  const unwatch = watchLayout()
  const proxy = { p: 0 }
  const tween = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: () => onProgress(proxy.p),
    scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
  })
  // Start where the page already is, rather than catching up from 0.
  tween.scrollTrigger?.getTween()?.progress(1)
  onProgress(proxy.p)
  return () => {
    tween.scrollTrigger?.kill()
    tween.kill()
    unwatch()
    unsync()
  }
}

/** Run `fn` on GSAP's ticker (after tweens have updated this frame). */
export function onFrame(fn: (now: number) => void) {
  const tick = () => fn(performance.now())
  gsap.ticker.add(tick)
  return () => gsap.ticker.remove(tick)
}
