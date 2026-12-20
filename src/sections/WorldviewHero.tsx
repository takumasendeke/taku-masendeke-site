import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cross } from '../components/Marks'
import { Photo } from '../components/Photo'
import { RiseLine } from '../components/Reveal'
import { profile } from '../data'
import { mediaSrc } from '../lib/media'
import { lux } from '../lib/motion'
import { afterFlip } from '../lib/theme'
import { webgl2 } from '../lib/webgl'
import { FACE, frame } from '../worldview/frame'

/** The portrait cut out of its wall and graded for the dark page (scripts/bake-face.py). */
const STILL = 'media/worldview/portrait-night.webp'
const MAPS = { geometry: 'media/worldview/face-geometry.png', surface: 'media/worldview/face-surface.png' }

/**
 * Worldview's landing: the owner's portrait as a point cloud lit by the pointer
 * (src/worldview/lidar.ts, loaded on demand), with glyphs falling behind it and a contour terrain
 * below. The canvas is fixed behind the page: scrolling on, the Worldview header comes up over the
 * cloud as it falls back and fades, so there is no gap between the two.
 *
 * The still underneath (the same photograph, cut out and graded for the dark) sits exactly where
 * the cloud will be (frame.ts): dimmed while the engine loads, wiped away by the first sweep,
 * which waits for the theme flip to land. Under reduced motion, without WebGL 2, or if the engine
 * fails or loses its context, the still simply stays, crisp.
 */
export function WorldviewHero() {
  const reduce = !!useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const still = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const [count, setCount] = useState(0)
  const scan = !reduce && !failed && webgl2()

  // The still, the crosshairs at eye level and the ruler over the crown, placed as the cloud is.
  useLayoutEffect(() => {
    const el = hero.current, box = still.current
    if (!el || !box) return
    const fit = () => {
      const f = frame(box.clientWidth, box.clientHeight)
      const [pw, ph] = FACE.size
      const px = (v: number) => `${v.toFixed(1)}px`
      el.style.setProperty('--sx', px(f.x))
      el.style.setProperty('--sy', px(f.y))
      el.style.setProperty('--sw', px(pw * f.s))
      el.style.setProperty('--sh', px(ph * f.s))
      el.style.setProperty('--eye', px(f.eye))
      el.style.setProperty('--crown', px(f.y + FACE.head[1] * ph * f.s))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const cv = canvas.current, el = hero.current, ph = still.current
    if (!scan || !cv || !el || !ph) return
    let disposed = false
    let stop = () => {}
    const fail = () => {
      if (!disposed) setFailed(true)
    }
    import('../worldview/lidar').then((m) => {
      if (disposed) return
      stop = m.createLidar(cv, {
        hero: el,
        maps: { geometry: mediaSrc(MAPS.geometry), surface: mediaSrc(MAPS.surface) },
        when: afterFlip,
        onReveal: (f) => {
          ph.style.clipPath = `inset(${(f * 100).toFixed(2)}% 0 0 0)`
          if (f >= 1) ph.style.visibility = 'hidden'
        },
        onCount: setCount,
        onFail: fail,
      })
    }, fail)
    return () => {
      disposed = true
      stop() // frees the GPU, drops the context, removes every listener and observer
      ph.style.clipPath = ''
      ph.style.visibility = ''
    }
  }, [scan])

  return (
    <section ref={hero} aria-label="Worldview" className="relative h-[100svh]">
      <div ref={still} className={`absolute inset-x-0 top-0 h-[100lvh] overflow-hidden ${scan ? 'opacity-40' : ''}`}>
        <div className="absolute" style={{ left: 'var(--sx)', top: 'var(--sy)', width: 'var(--sw)', height: 'var(--sh)' }}>
          <Photo path={STILL} alt={`Portrait of ${profile.name}`} loading="eager" fetchPriority="high" className="h-full w-full" />
        </div>
      </div>
      {scan && (
        <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[100lvh]">
          <canvas ref={canvas} className="block h-full w-full" />
        </div>
      )}

      {/* The name, as on the cover: difference blend on the layer itself. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[100svh] mix-blend-difference">
        <p aria-hidden className="absolute inset-0 mx-auto max-w-[1600px] px-5 text-[#f4f4f2] md:px-10">
          <span className="editorial absolute left-5 top-[19%] text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:left-10 md:top-[16%]">
            <RiseLine delay={0.35}>Takudzwa</RiseLine>
          </span>
          <span className="editorial absolute right-5 bottom-[17%] text-right text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:right-10 md:bottom-[14%]">
            <RiseLine delay={0.55} className="text-[0.22em] italic tracking-[0.02em]">
              Antony
            </RiseLine>
            <RiseLine delay={0.5}>Masendeke</RiseLine>
          </span>
        </p>
      </div>

      {/* Instrument marks and corner notes */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto h-[100svh] max-w-[1600px] px-5 mix-blend-difference md:px-10">
        <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.2)} className="absolute inset-x-5 md:inset-x-10" style={{ top: 'var(--eye, 46%)' }}>
          <Cross left="0%" className="[&>span]:bg-white/45" />
          <Cross left="25%" className="hidden md:block [&>span]:bg-white/45" />
          <Cross left="75%" className="hidden md:block [&>span]:bg-white/45" />
          <Cross left="100%" className="[&>span]:bg-white/45" />
        </motion.div>
        <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.3)} className="absolute left-1/2 hidden h-3 w-[124px] -translate-x-1/2 items-end justify-between md:flex" style={{ top: 'calc(var(--crown, 15%) - 2.5rem)' }}>
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i} className={`w-px ${i % 5 === 0 ? 'h-3 bg-white/75' : 'h-1.5 bg-white/35'}`} />
          ))}
          {!reduce && (
            <motion.span className="absolute inset-0" animate={{ x: ['0%', '100%'] }} transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}>
              <span className="absolute bottom-0 left-0 h-3 w-px bg-white" />
            </motion.span>
          )}
        </motion.div>

        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.8)} className="label absolute left-5 top-20 text-white md:left-10 md:top-24">
          <span className="text-white">Worldview</span> — Vol. II
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.9)} className="label absolute right-5 top-20 text-right text-white md:right-10 md:top-24">
          {scan ? (
            <>
              Point cloud
              <br />
              <span className="mono text-white">{count ? count.toLocaleString('en-GB') : '—'}</span> returns
            </>
          ) : (
            <>
              {profile.title}
              <br />
              <span className="text-white">Cape Town</span>
            </>
          )}
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.1)} className="absolute inset-x-5 bottom-0 flex items-end justify-between py-5 sm:grid sm:grid-cols-[1fr_auto_1fr] md:inset-x-10">
          <span className="mono hidden text-[10px] tracking-[0.12em] text-white sm:inline">33.9249° S · 18.4241° E</span>
          <span className="flex flex-col items-start gap-3 sm:items-center">
            <span className="label text-white">
              {scan ? (
                <>
                  <span className="hidden [@media(hover:hover)]:inline">Move to light the scan</span>
                  <span className="[@media(hover:hover)]:hidden">Touch to light the scan</span>
                </>
              ) : (
                'Scroll to read'
              )}
            </span>
            <span className="relative h-8 w-px overflow-hidden bg-white/30">
              <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-white" animate={reduce ? undefined : { y: ['-100%', '200%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }} />
            </span>
          </span>
          <span className="mono text-right text-[10px] tracking-[0.12em] text-white">MMXXVI</span>
        </motion.div>
      </div>
    </section>
  )
}
