/**
 * Overscroll unlock gate (tiny, loaded with the page; no Three.js or GSAP here).
 *
 * At the bottom of the page, scrolling further does nothing visible, but the gate counts it:
 * wheel delta, an upward touch drag, or held ArrowDown / PageDown / Space. Intent has to be
 * sustained: at least `dwellMs` of continuous pushing (gaps under `gapMs`) and `distance`
 * px of accumulated delta. Let go early and the meter drains. Casual visitors who simply
 * reach the footer never trigger it.
 */

export type GateOptions = {
  /** True while the end of the footer is at the bottom of the viewport. */
  isArmed: () => boolean
  /** 0..1 while charging (drives the subtle meter). */
  onProgress: (p: number) => void
  onUnlock: () => void
  dwellMs?: number
  distance?: number
  gapMs?: number
}

export function createOverscrollGate(o: GateOptions) {
  const dwell = o.dwellMs ?? 750
  const distance = o.distance ?? 420
  const gap = o.gapMs ?? 260
  let startAt = 0, lastAt = 0, sum = 0, shown = 0, raf = 0, touchY: number | null = null, done = false
  // A gesture only counts if it STARTED at the bottom. The wheel stream (or the touch drag)
  // that carried the visitor down to the footer, including trackpad momentum, is ignored:
  // they have to stop, then push again.
  let wheelLast = 0, wheelFromBottom = false, touchFromBottom = false

  const atBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4

  const level = (now: number) => (startAt ? Math.min(1, Math.min((now - startAt) / dwell, sum / distance)) : 0)

  // Draw the meter: follow the charge, drain when intent stops.
  const tick = () => {
    const now = performance.now()
    if (startAt && now - lastAt > gap) {
      startAt = 0
      sum = 0
    }
    const want = level(now)
    shown += (want - shown) * (want > shown ? 0.35 : 0.12)
    o.onProgress(shown < 0.002 ? 0 : shown)
    raf = shown > 0.002 || startAt ? requestAnimationFrame(tick) : 0
  }

  const push = (delta: number) => {
    if (done || delta <= 0 || !o.isArmed() || !atBottom()) return
    const now = performance.now()
    if (!startAt || now - lastAt > gap) {
      startAt = now
      sum = 0
    }
    lastAt = now
    sum += delta
    if (!raf) raf = requestAnimationFrame(tick)
    if (now - startAt >= dwell && sum >= distance) {
      done = true
      o.onProgress(1)
      o.onUnlock()
    }
  }

  const onWheel = (e: WheelEvent) => {
    const now = performance.now()
    if (now - wheelLast > gap) wheelFromBottom = atBottom() // a new wheel stream begins
    wheelLast = now
    if (wheelFromBottom) push(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY)
  }
  const onTouchStart = (e: TouchEvent) => {
    touchY = e.touches[0]?.clientY ?? null
    touchFromBottom = atBottom()
  }
  const onTouchMove = (e: TouchEvent) => {
    const y = e.touches[0]?.clientY
    if (touchY === null || y === undefined || !touchFromBottom) return
    push((touchY - y) * 1.6) // dragging up = scrolling down
    touchY = y
  }
  const onTouchEnd = () => (touchY = null)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) push(60)
  }

  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('keydown', onKey)

  return {
    reset() {
      done = false
      startAt = sum = shown = 0
      o.onProgress(0)
    },
    dispose() {
      cancelAnimationFrame(raf)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKey)
    },
  }
}
