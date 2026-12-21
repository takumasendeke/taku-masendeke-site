import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FrostedPortrait } from '../components/FrostedPortrait'
import { RiseLine } from '../components/Reveal'
import { createGlassState } from '../cover/glass'
import { profile } from '../data'
import { useLenis } from '../lib/lenis'
import { afterFlip, flipping } from '../lib/theme'
import { lux } from '../lib/motion'
import { webgl2 } from '../lib/webgl'
import { Intro } from './Intro'

type Engine = typeof import('../cover/engine')
type Shatter = InstanceType<Engine['CoverShatter']>

const portrait = `${import.meta.env.BASE_URL}media/portrait.jpg`

/** Scroll length of the transition, beyond the cover's own screen (svh). */
const RUN = 150
const RUN_REDUCED = 60

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const remap = (x: number, a: number, b: number) => clamp01((x - a) / (b - a))
const smooth = (x: number) => x * x * (3 - 2 * x)
const easeOut = (x: number) => 1 - (1 - x) ** 3

/**
 * The cover, and the way off it. A tall stage holds a sticky viewport with four layers:
 *
 *   intro        (bottom) the first page: eyebrow, statement, drifting strips
 *   portrait     the fluted-glass portrait (FrostedPortrait, raw WebGL)
 *   shards       the same glass as Three.js shards (src/cover), lazily loaded
 *   name + notes (top) set in difference blend
 *
 * Scrolling through the stage breaks the glass: hairline cracks spread from the eyes (p 0–0.18),
 * the shards burst toward and past the camera (0.18–0.88), and the intro, already behind the
 * glass, comes forward from 96 % scale and 20 % opacity (0.62–1). On the first scroll frame the
 * shard canvas takes over from the portrait canvas with the very same pixels; at rest it is the
 * portrait canvas that shows.
 *
 * Until the shard engine has loaded, and always under reduced motion or without WebGL 2, the
 * stage crossfades instead (portrait out, intro in). The engine takes over only from the top of
 * the stage or while the stage is off screen, so the switch is never seen mid-transition.
 */
export function Cover() {
  const reduce = !!useReducedMotion()
  const lenis = useLenis()
  const stage = useRef<HTMLElement>(null)
  const portraitLayer = useRef<HTMLDivElement>(null)
  const shardCanvas = useRef<HTMLCanvasElement>(null)
  const nameLayer = useRef<HTMLDivElement>(null)
  const notes = useRef<HTMLDivElement>(null)
  const introLayer = useRef<HTMLDivElement>(null)
  const glass = useRef(createGlassState())
  const shattering = useRef(false)
  const handover = useRef<((raw: number) => void) | null>(null)

  // Coming back from Life or Worldview, the page mounts while the colours are still turning: the
  // portrait waits for them to land, so it wipes in over the ground it was made for rather than
  // rising as a pale panel over a passing tint.
  const [wipe, setWipe] = useState(() => !flipping())
  useEffect(() => (wipe ? undefined : afterFlip(() => setWipe(true))), [wipe])

  const { scrollYProgress } = useScroll({ target: stage, offset: ['start start', 'end end'] })

  const paint = useCallback(
    (p: number) => {
      const pl = portraitLayer.current, nl = nameLayer.current, nt = notes.current, il = introLayer.current
      const g = glass.current
      if (!pl || !nl || !nt || !il) return
      if (shattering.current) {
        g.frost = clamp01(p / 0.06) // the clear circle closes as the glass starts to crack
        g.hold = p > 0
        pl.style.opacity = ''
        pl.style.visibility = p > 0 ? 'hidden' : ''
        const name = 1 - smooth(remap(p, 0.02, 0.16))
        nl.style.opacity = String(name)
        nl.style.transform = `translate3d(0, ${(-60 * (1 - name)).toFixed(1)}px, 0)`
        nt.style.opacity = String(1 - smooth(remap(p, 0, 0.1)))
        const k = easeOut(remap(p, 0.62, 1))
        il.style.visibility = p > 0 ? '' : 'hidden'
        il.style.opacity = String(0.2 + 0.8 * k)
        il.style.transform = `scale(${(0.96 + 0.04 * k).toFixed(4)})`
      } else {
        g.frost = clamp01(p * 4)
        g.hold = false
        const show = 1 - smooth(remap(p, 0.12, 0.6))
        pl.style.opacity = String(show)
        pl.style.visibility = show > 0 ? '' : 'hidden'
        nl.style.opacity = String(1 - smooth(remap(p, 0.02, 0.3)))
        nl.style.transform = ''
        nt.style.opacity = String(1 - smooth(remap(p, 0, 0.2)))
        const k = smooth(remap(p, 0.3, 0.85))
        il.style.visibility = k > 0 ? '' : 'hidden'
        il.style.opacity = String(k)
        il.style.transform = ''
      }
    },
    [],
  )

  // Crossfade driver (until, or instead of, the shatter).
  useLayoutEffect(() => paint(scrollYProgress.get()), [paint, scrollYProgress])
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    if (!shattering.current) paint(v)
    handover.current?.(v)
  })

  // The shatter: load the engine at idle, then hand over at a moment nobody can see the switch.
  useEffect(() => {
    const cv = shardCanvas.current, st = stage.current, g = glass.current
    if (reduce || !cv || !st || !webgl2()) return
    let disposed = false
    let shatter: Shatter | null = null
    let stopScrub = () => {}
    let stopFrames = () => {}
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(st)

    const fallBack = () => {
      stopFrames()
      stopScrub()
      shatter?.dispose()
      shatter = null
      shattering.current = false
      cv.style.visibility = 'hidden'
      paint(scrollYProgress.get())
    }

    const begin = (m: Engine) => {
      if (!shatter) return
      const s = shatter
      shattering.current = true
      let p = 0
      let atRest = 3 // frames spent at p = 0; the shard canvas stays up for two of them
      let shown = false
      stopScrub = m.createCoverScrub(st, lenis, (v) => {
        p = v
        paint(v)
      })
      stopFrames = m.onFrame((now) => {
        const live = visible && p > 0 && p < 0.92
        atRest = live ? 0 : atRest + 1
        // Back at rest the portrait canvas draws again on its next frame; keep the (identical)
        // shard frame over it until then.
        const show = live || (visible && p === 0 && atRest <= 2)
        if (show) s.render(now, p)
        if (show !== shown) {
          shown = show
          cv.style.visibility = show ? 'visible' : 'hidden'
        }
      })
      s.onLost = fallBack
    }

    const load = () =>
      import('../cover/engine')
        .then(async (m) => {
          if (disposed) return
          shatter = new m.CoverShatter(cv, g, portrait)
          await shatter.ready
          if (disposed) return
          handover.current = (raw) => {
            if (raw >= 0.02 && visible) return
            handover.current = null
            begin(m)
          }
          handover.current(scrollYProgress.get())
        })
        .catch(() => {
          if (!disposed) fallBack()
        })

    const ric = typeof requestIdleCallback === 'function'
    const idle = ric ? requestIdleCallback(load, { timeout: 2500 }) : window.setTimeout(load, 1200)
    return () => {
      disposed = true
      if (ric) cancelIdleCallback(idle)
      else window.clearTimeout(idle)
      io.disconnect()
      handover.current = null
      stopFrames()
      stopScrub() // kills the ScrollTrigger
      shatter?.dispose() // frees the GPU and drops the WebGL context
      shattering.current = false
      g.hold = false
    }
  }, [reduce, lenis, paint, scrollYProgress])

  return (
    <section id="cover" ref={stage} className="relative" style={{ height: `calc(100svh + ${reduce ? RUN_REDUCED : RUN}svh)` }}>
      <div className="sticky top-0 isolate h-[100svh] overflow-hidden bg-canvas text-fg">
        {/* Name, set across the portrait. The blend sits on the layer: the layer's z-index makes it a
            stacking context, so a blend on the h1 inside would only see the empty layer. */}
        <div ref={nameLayer} className="pointer-events-none absolute inset-0 z-30 mix-blend-difference will-change-transform">
          <h1 className="absolute inset-0 mx-auto max-w-[1600px] px-5 text-[#f4f4f2] md:px-10">
            <span className="sr-only">{profile.name}</span>
            <span aria-hidden className="editorial absolute left-5 top-[19%] text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:left-10 md:top-[16%]">
              <RiseLine delay={0.55}>Takudzwa</RiseLine>
            </span>
            <span aria-hidden className="editorial absolute right-5 bottom-[17%] text-right text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:right-10 md:bottom-[14%]">
              <RiseLine delay={0.75} className="text-[0.22em] italic tracking-[0.02em]">
                Antony
              </RiseLine>
              <RiseLine delay={0.7}>Masendeke</RiseLine>
            </span>
          </h1>
        </div>

        {/* Corner notes */}
        <div ref={notes} className="pointer-events-none absolute inset-0 z-40 mx-auto max-w-[1600px] px-5 mix-blend-difference md:px-10">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1)} className="label absolute left-5 top-20 text-white md:left-10 md:top-24">
            <span className="text-white">Monograph</span> — Vol. I
          </motion.p>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.1)} className="label absolute right-5 top-20 text-right text-white md:right-10 md:top-24">
            {profile.title}
            <br />
            <span className="text-white">Cape Town</span>
          </motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.4)} className="absolute inset-x-5 bottom-0 flex items-end justify-between py-5 sm:grid sm:grid-cols-[1fr_auto_1fr] md:inset-x-10">
            <span className="mono hidden text-[10px] tracking-[0.12em] text-white sm:inline">33.9249° S · 18.4241° E</span>
            <span className="flex flex-col items-start gap-3 sm:items-center">
              <span className="label text-white">
                <span className="hidden [@media(hover:hover)]:inline">Move to clear the glass</span>
                <span className="[@media(hover:hover)]:hidden">Touch to clear the glass</span>
              </span>
              <span className="relative h-8 w-px overflow-hidden bg-white/30">
                <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-white" animate={{ y: ['-100%', '200%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }} />
              </span>
            </span>
            <span className="mono text-right text-[10px] tracking-[0.12em] text-white">MMXXVI</span>
          </motion.div>
        </div>

        {/* The glass, as one pane (rest) and as shards (on the way through) */}
        <div ref={portraitLayer} className="absolute inset-0 z-10">
          <motion.div initial={{ clipPath: 'inset(100% 0 0 0)' }} animate={wipe ? { clipPath: 'inset(0% 0 0 0)' } : undefined} transition={lux(1.8, 0.1)} className="absolute inset-0">
            <FrostedPortrait src={portrait} alt={`Portrait of ${profile.name}`} state={glass} className="h-full w-full bg-canvas" />
          </motion.div>
        </div>
        <canvas ref={shardCanvas} aria-hidden className="pointer-events-none absolute inset-0 z-20 block h-full w-full" style={{ visibility: 'hidden' }} />

        {/* Behind the glass: the first page */}
        <div ref={introLayer} className="absolute inset-0 z-0 origin-center will-change-transform" style={{ visibility: 'hidden' }}>
          <Intro />
        </div>
      </div>
    </section>
  )
}
