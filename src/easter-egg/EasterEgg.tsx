import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLenis } from '../lib/lenis'
import { createOverscrollGate } from './gate'

type Engine = typeof import('./engine')

/**
 * Hidden post-footer easter egg. Place it directly after the footer.
 *
 *  locked   → only `#easter-egg-sentinel` (zero-height) exists below the footer, so the page ends at
 *             "Let's talk". Once the footer comes near, the engine chunk (Three.js + GSAP)
 *             is prefetched and a ScrollTrigger arms the gate when the footer's end reaches
 *             the bottom of the viewport. Pushing on past the end (wheel / touch drag / keys)
 *             for ~750ms fills a hairline meter, then unlocks.
 *  unlocked → `#easter-egg-stage` (~360vh, sticky 100vh canvas) is mounted under the footer,
 *             the scene and scroll rig start, and the page glides into it. Esc, the
 *             "Back to Let's talk" buttons, or scrolling back up above the stage, return to
 *             the footer and tear everything down (renderer, GPU memory, triggers, listeners).
 *
 * The stage is a plain div (no landmark) that only exists while unlocked; its canvas is
 * aria-hidden, and the two exit buttons are the only focusable things it brings (the end one
 * stays visibility:hidden, so out of the tab order, until it fades in).
 */
export function EasterEgg() {
  const lenis = useLenis()
  const reduce = !!useReducedMotion()
  const sentinel = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const endPanel = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const armed = useRef<boolean | null>(null) // null until the ScrollTrigger arming exists
  const [open, setOpen] = useState(false)
  const [announce, setAnnounce] = useState('')
  const gateReset = useRef<() => void>(() => {})
  const leaving = useRef(false)

  const footer = () => sentinel.current?.previousElementSibling as HTMLElement | null

  // Prefetch the engine when the footer approaches, then arm with ScrollTrigger.
  useEffect(() => {
    const f = footer()
    if (!f) return
    let stopArming: (() => void) | undefined
    let cancelled = false
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || engine.current) return
        io.disconnect()
        void import('./engine').then((m) => {
          if (cancelled) return
          engine.current = m
          stopArming = m.createArming(f, lenis, (on) => {
            armed.current = on
            document.documentElement.classList.toggle('ee-armed', on) // overscroll-behavior: none while armed
          })
        })
      },
      { rootMargin: '0px 0px 800px 0px' },
    )
    io.observe(f)
    return () => {
      cancelled = true
      io.disconnect()
      stopArming?.()
      document.documentElement.classList.remove('ee-armed')
    }
  }, [lenis])

  // The overscroll gate (only while locked).
  useEffect(() => {
    if (open) return
    const gate = createOverscrollGate({
      // Before the engine has loaded, fall back to "we're at the very bottom".
      isArmed: () => armed.current ?? true,
      onProgress: (p) => {
        const el = meter.current
        if (!el) return
        el.style.setProperty('--p', String(p))
      },
      onUnlock: () => setOpen(true),
    })
    gateReset.current = gate.reset
    return () => gate.dispose()
  }, [open])

  // Leave: glide back to the end of the footer, then unmount the stage (which disposes the scene).
  const exit = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    const f = footer()
    const target = f ? f.offsetTop + f.offsetHeight - window.innerHeight : 0
    const done = () => {
      setOpen(false)
      setAnnounce('')
      leaving.current = false
      gateReset.current()
    }
    if (lenis) lenis.scrollTo(target, { duration: reduce ? 0 : 1.4, force: true, onComplete: done })
    else {
      window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' })
      window.setTimeout(done, reduce ? 0 : 900)
    }
  }, [lenis, reduce])

  // While open: build the scene + rig, wire pointer/Esc/visibility, and tear it all down on close.
  useLayoutEffect(() => {
    if (!open) return
    const st = stage.current, cv = canvas.current
    if (!st || !cv) return
    let disposed = false
    let teardown = () => {}
    lenis?.resize()

    void (engine.current ? Promise.resolve(engine.current) : import('./engine')).then((m) => {
      if (disposed) return
      engine.current = m
      const scene = new m.EasterEggScene(cv, { reducedMotion: reduce, modelUrl: `${import.meta.env.BASE_URL}models/character.glb` })
      const stopRig = m.createScrollRig({
        stage: st,
        lenis,
        onProgress: (t) => {
          scene.setProgress(t)
          const end = Math.min(1, Math.max(0, (t - 0.9) / 0.08))
          const panel = endPanel.current
          if (panel) {
            panel.style.setProperty('--end', String(end))
            panel.style.visibility = end > 0.02 ? 'visible' : 'hidden' // not focusable until it shows
          }
        },
        onVelocity: (v) => scene.setVelocity(v),
      })
      // Render only while the stage is on screen.
      const io = new IntersectionObserver(([e]) => scene.setActive(e.isIntersecting))
      io.observe(st)
      const onPointer = (e: PointerEvent) => scene.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1)
      window.addEventListener('pointermove', onPointer, { passive: true })
      // Scrolling back up above the stage counts as leaving.
      let entered = false
      const onScroll = () => {
        const top = st.getBoundingClientRect().top
        if (top < window.innerHeight * 0.5) entered = true
        else if (entered && top > window.innerHeight + 40 && !leaving.current) {
          leaving.current = true
          setOpen(false)
          setAnnounce('')
          leaving.current = false
          gateReset.current()
        }
      }
      window.addEventListener('scroll', onScroll, { passive: true })
      teardown = () => {
        window.removeEventListener('pointermove', onPointer)
        window.removeEventListener('scroll', onScroll)
        io.disconnect()
        stopRig()
        scene.dispose()
      }
      setAnnounce('A hidden scene opened below. Press Escape to go back.')
      // Ease the visitor into the opening frames.
      if (!reduce) {
        const to = window.scrollY + window.innerHeight * 0.45
        if (lenis) lenis.scrollTo(to, { duration: 1.6, force: true })
        else window.scrollTo({ top: to, behavior: 'smooth' })
      }
    })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exit()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      disposed = true
      window.removeEventListener('keydown', onKey)
      teardown()
      lenis?.resize()
    }
  }, [open, lenis, reduce, exit])

  return (
    <>
      <div id="easter-egg-sentinel" ref={sentinel} aria-hidden className="relative z-20 h-0">
        {/* The arming meter: a hairline that grows from the centre while someone keeps pushing.
            z-20 so it paints over the footer (z-10); the sentinel itself has no height. */}
        <div ref={meter} className="ee-meter pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 pb-[26px] md:pb-[30px]" style={{ ['--p' as string]: 0 }}>
          <span className="mono hidden text-[10px] tracking-[0.2em] text-white/60 uppercase md:block">Keep going</span>
          <span className="block h-[2px] w-[min(40vw,320px)] origin-center rounded-full bg-accent" />
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      {open && (
        <div id="easter-egg-stage" ref={stage} className="relative bg-night" style={{ height: reduce ? '100svh' : '360vh' }}>
          <div className="sticky top-0 h-[100svh] overflow-hidden">
            <canvas ref={canvas} aria-hidden className="block h-full w-full" />
            <button type="button" onClick={exit} className="absolute top-5 right-5 rounded-full border border-white/20 px-4 py-2 text-[11px] font-medium tracking-[0.12em] text-white/80 uppercase transition-colors hover:border-white hover:bg-white hover:text-night">
              Esc · Back to Let’s talk
            </button>
            <div ref={endPanel} className="ee-end pointer-events-none absolute inset-0 flex items-end justify-center pb-[12vh]" style={{ ['--end' as string]: reduce ? 1 : 0, visibility: reduce ? 'visible' : 'hidden' }}>
              <button type="button" onClick={exit} className="pointer-events-auto rounded-full bg-white px-6 py-3 text-[12px] font-medium tracking-[0.12em] text-night uppercase">
                Back to Let’s talk
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
