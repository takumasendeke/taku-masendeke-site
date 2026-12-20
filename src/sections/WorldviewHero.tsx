import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Photo } from '../components/Photo'
import { RiseLine } from '../components/Reveal'
import { EYES, eyeLine } from '../cover/glass'
import { profile } from '../data'
import { mediaSrc } from '../lib/media'
import { lux } from '../lib/motion'
import { afterFlip } from '../lib/theme'
import { webgl2 } from '../lib/webgl'

const PORTRAIT = 'media/portrait.jpg'
/** The portrait's shape (1344 × 756), to frame the still photograph the way the scan is framed. */
const ASPECT = 16 / 9

/** object-position for a cover-fit photograph with the eyes where the cover and the scan put them. */
function framing(W: number, H: number) {
  const sw = Math.max(W, H * ASPECT), sh = sw / ASPECT
  const x = Math.min(0, Math.max(W - sw, W * 0.5 - EYES.x * sw))
  const y = Math.min(0, Math.max(H - sh, H * eyeLine(W > H) - EYES.y * sh))
  return `${x.toFixed(1)}px ${y.toFixed(1)}px`
}

/**
 * Worldview's landing: the cover's portrait, without the glass, as a LiDAR point cloud
 * (src/worldview/lidar.ts, loaded on demand) that scatters around the pointer and rebuilds
 * itself. The canvas is fixed behind the page: scrolling on, the Worldview header comes up over
 * the cloud as it falls back into depth and fades, so there is no gap between the two.
 *
 * The photograph underneath is the poster: dimmed while the engine loads, wiped away by the
 * scan's first sweep, which waits for the theme flip to land. Under reduced motion, without
 * WebGL 2, or if the engine fails or loses its context, the photograph simply stays, crisp.
 */
export function WorldviewHero() {
  const reduce = !!useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const still = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const [count, setCount] = useState(0)
  const scan = !reduce && !failed && webgl2()

  useLayoutEffect(() => {
    const el = still.current
    if (!el) return
    const fit = () => el.style.setProperty('--focus', framing(el.clientWidth, el.clientHeight))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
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
        src: mediaSrc(PORTRAIT),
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
      <div ref={still} className={`absolute inset-x-0 top-0 h-[100lvh] overflow-hidden ${scan ? 'opacity-[0.16] grayscale' : ''}`}>
        <Photo path={PORTRAIT} alt={`Portrait of ${profile.name}`} loading="eager" fetchPriority="high" className="h-full w-full object-cover [object-position:var(--focus,50%_40%)]" />
      </div>
      {/* The still photograph comes up out of the night ground, so the light header reads over
          its pale wall. Short: the difference-blended notes below must sit on the photo itself
          (difference against a mid-grey would leave them grey on grey). */}
      {!scan && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[100lvh] bg-[linear-gradient(to_bottom,var(--color-canvas),transparent_10.5%)]" />}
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

      {/* Corner notes */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto h-[100svh] max-w-[1600px] px-5 mix-blend-difference md:px-10">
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
                  <span className="hidden [@media(hover:hover)]:inline">Move to scatter the scan</span>
                  <span className="[@media(hover:hover)]:hidden">Touch to scatter the scan</span>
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
