import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CvPill } from '../components/CvPill'
import { Cross } from '../components/Marks'
import { Photo } from '../components/Photo'
import { RiseLine } from '../components/Reveal'
import { pill, Roll } from '../components/Roll'
import { profile } from '../data'
import { mediaSrc } from '../lib/media'
import { lux } from '../lib/motion'
import { afterFlip } from '../lib/theme'
import { follow, hrefOf, type Mode } from '../lib/useHashRoute'
import { webgl2 } from '../lib/webgl'
import { FACE, frame } from '../lidar/frame'

/** The portrait cut out of its wall and graded for the dark page (scripts/bake-face.py). */
const STILL = 'media/lidar/portrait-night.webp'
const MAPS = { geometry: 'media/lidar/face-geometry.png', surface: 'media/lidar/face-surface.png' }

/**
 * The Engineer page's landing (the dark side): the owner's portrait as a point cloud lit by the
 * pointer (src/lidar/lidar.ts, loaded on demand), with glyphs falling behind it and a contour
 * terrain below. Over it the name, and the title with the ways to the projects and the CV, for
 * whoever has ten seconds. The canvas is fixed behind the page: scrolling on, the intro comes up over the
 * cloud as it falls back and fades, so there is no gap between the two.
 *
 * The cloud fades in once the theme flip has landed; no photograph shows before it. The still
 * (the same photograph, cut out and graded for the dark, framed as the cloud is by frame.ts) is
 * only the stand-in: under reduced motion, without WebGL 2, or if the engine fails or loses its
 * context, it shows instead, crisp.
 */
export function LidarHero({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const reduce = !!useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const still = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const [count, setCount] = useState(0)
  const scan = !reduce && !failed && webgl2()

  // The still and the crosshairs at eye level, placed as the cloud is.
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
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const cv = canvas.current, el = hero.current
    if (!scan || !cv || !el) return
    let disposed = false
    let stop = () => {}
    const fail = () => {
      if (!disposed) setFailed(true)
    }
    import('../lidar/lidar').then((m) => {
      if (disposed) return
      stop = m.createLidar(cv, {
        hero: el,
        maps: { geometry: mediaSrc(MAPS.geometry), surface: mediaSrc(MAPS.surface) },
        when: afterFlip,
        onCount: setCount,
        onFail: fail,
      })
    }, fail)
    return () => {
      disposed = true
      stop() // frees the GPU, drops the context, removes every listener and observer
    }
  }, [scan])

  return (
    <section ref={hero} id="cover" className="relative h-[100svh] print:hidden">
      {/* The box is always there: it measures the frame for the crosshairs. */}
      <div ref={still} className="absolute inset-x-0 top-0 h-[100lvh] overflow-hidden">
        {!scan && (
          <div className="absolute" style={{ left: 'var(--sx)', top: 'var(--sy)', width: 'var(--sw)', height: 'var(--sh)' }}>
            <Photo path={STILL} alt={`Portrait of ${profile.name}`} loading="eager" fetchPriority="high" className="h-full w-full" />
          </div>
        )}
      </div>
      {scan && (
        <div role="img" aria-label={`Portrait of ${profile.name} as a point cloud`} className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[100lvh]">
          <canvas ref={canvas} className="block h-full w-full" />
        </div>
      )}

      {/* The name, as on the cover: difference blend on the layer itself. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[100svh] mix-blend-difference">
        <h1 className="absolute inset-0 mx-auto max-w-[1600px] px-5 text-[#f4f4f2] md:px-10">
          <span className="sr-only">{profile.name}</span>
          <span aria-hidden className="editorial absolute left-5 top-[19%] text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:left-10 md:top-[16%]">
            <RiseLine delay={0.35}>Takudzwa</RiseLine>
          </span>
          <span aria-hidden className="editorial absolute right-5 bottom-[max(17%,13rem)] text-right sm:bottom-[17%] text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:right-10 md:bottom-[14%]">
            <RiseLine delay={0.55} className="text-[max(0.22em,14px)] italic tracking-[0.02em]">
              Antony
            </RiseLine>
            <RiseLine delay={0.5}>Masendeke</RiseLine>
          </span>
        </h1>
      </div>

      {/* Instrument marks and corner notes. On a short, wide screen the first name reaches up to the left one, and on a
          sideways phone the surname down to the hint: there they give way. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto h-[100svh] max-w-[1600px] px-5 mix-blend-difference md:px-10">
        <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.2)} className="absolute inset-x-5 md:inset-x-10" style={{ top: 'var(--eye, 46%)' }}>
          <Cross left="0%" className="[&>span]:bg-white/45" />
          <Cross left="25%" className="hidden md:block [&>span]:bg-white/45" />
          <Cross left="75%" className="hidden md:block [&>span]:bg-white/45" />
          <Cross left="100%" className="[&>span]:bg-white/45" />
        </motion.div>
        <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.3)} className="absolute left-1/2 top-24 hidden h-3 w-[124px] -translate-x-1/2 items-end justify-between md:flex">
          {Array.from({ length: 11 }, (_, i) => (
            <span key={i} className={`w-px ${i % 5 === 0 ? 'h-3 bg-white/75' : 'h-1.5 bg-white/35'}`} />
          ))}
          {!reduce && (
            <motion.span className="absolute inset-0" animate={{ x: ['0%', '100%'] }} transition={{ duration: 7, repeat: Infinity, ease: 'linear' }}>
              <span className="absolute bottom-0 left-0 h-3 w-px bg-white" />
            </motion.span>
          )}
        </motion.div>

        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.8)} className="label absolute left-5 top-20 text-white md:left-10 md:top-24 [@media(max-height:780px)_and_(orientation:landscape)]:hidden">
          <span className="text-white">Monograph</span> — Vol. I
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.9)} className="label absolute right-5 top-20 text-right text-white md:right-10 md:top-24">
          {scan ? (
            <>
              Point cloud
              <br />
              <span className="mono text-white">{count ? count.toLocaleString('en-GB') : '—'}</span> returns
            </>
          ) : (
            profile.location.split(', ').map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))
          )}
        </motion.p>
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.1)} className="absolute inset-x-5 bottom-0 flex items-end justify-between py-5 sm:grid sm:grid-cols-[1fr_auto_1fr] md:inset-x-10">
          <span className="mono hidden text-[12px] tracking-[0.12em] text-white sm:inline">33.9249° S · 18.4241° E</span>
          <span className="flex flex-col items-start gap-3 sm:items-center [@media(max-height:520px)]:invisible">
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
          <span className="mono text-right text-[12px] tracking-[0.12em] text-white">MMXXVI</span>
        </motion.div>
      </div>

      {/* Outside the blend, so the pills keep their colours; beside the surname where there is room, under it on a phone. */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.9)} className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto h-[100svh] max-w-[1600px]">
        <div className="absolute bottom-24 left-5 sm:bottom-[17%] md:bottom-[14%] md:left-10">
          <p className="serif text-[clamp(1.75rem,2.6vw,2.5rem)] text-fg">{profile.title}</p>
          <div className="pointer-events-auto mt-4 flex gap-2">
            <a href={hrefOf('engineer', 'monograph')} onClick={follow(() => onNavigate('engineer', 'monograph'))} className={pill(true)}>
              <Roll>Projects</Roll>
            </a>
            <CvPill>CV</CvPill>
          </div>
        </div>
      </motion.div>
    </section>
  )
}
