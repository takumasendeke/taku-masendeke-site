import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Photo } from '../components/Photo'
import { RiseLine } from '../components/Reveal'
import { Roll } from '../components/Roll'
import { profile } from '../data'
import { DYE, frame, POSTER } from '../life/frame'
import { mediaSrc } from '../lib/media'
import { lux } from '../lib/motion'
import { afterFlip } from '../lib/theme'
import type { Mode } from '../lib/useHashRoute'
import { webgl2 } from '../lib/webgl'

/** The poster at rest, captured from the shader (paper left transparent). */
const STILL = 'media/life/poster-still.webp'
const MAPS = { masks: 'media/life/poster-masks.png', photo: 'media/life/poster-photo.jpg', word: 'media/life/poster-word.png' }

/** The three parts of the Life page, each with its colour. */
const LIFE_PARTS = [
  { id: 'sport', label: 'Sport', dot: 'bg-life-red' },
  { id: 'archive', label: 'Life story', dot: 'bg-life-amber' },
  { id: 'stream', label: 'Stream', dot: 'bg-life-blue' },
] as const

/**
 * Life's landing: the owner's side profile as a psychedelic poster on cream paper — copies of
 * the head nested into the ear, ENIGMATIC lettered over the crown — drawn live by
 * src/life/poster.ts (loaded on demand). Its colours sway very slightly on their own, like
 * something thick, and a passing pointer drags and swirls them; they wobble back.
 *
 * The poster fades in once the theme flip has landed. The still (the same poster, captured from
 * the shader and placed by the same frame.ts) shows instead under reduced motion, without
 * WebGL 2, or if the engine fails or loses its context.
 */
export function LifeHero({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const reduce = !!useReducedMotion()
  const hero = useRef<HTMLElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const live = !reduce && !failed && webgl2()

  // The still, placed as the live poster is.
  useLayoutEffect(() => {
    const el = hero.current, b = box.current
    if (!el || !b) return
    const fit = () => {
      // The still is the crop widened by the dye's reach at the sides and the top.
      const f = frame(b.clientWidth, b.clientHeight)
      const [pw, ph] = POSTER.size
      const px = (v: number) => `${v.toFixed(1)}px`
      el.style.setProperty('--px', px(f.x - DYE * f.s))
      el.style.setProperty('--py', px(f.y - DYE * f.s))
      el.style.setProperty('--pw', px((pw + 2 * DYE) * f.s))
      el.style.setProperty('--ph', px((ph + DYE) * f.s))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(b)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const cv = canvas.current, el = hero.current
    if (!live || !cv || !el) return
    let disposed = false
    let stop = () => {}
    const fail = () => {
      if (!disposed) setFailed(true)
    }
    import('../life/poster').then((m) => {
      if (disposed) return
      stop = m.createPoster(cv, {
        hero: el,
        maps: { masks: mediaSrc(MAPS.masks), photo: mediaSrc(MAPS.photo), word: mediaSrc(MAPS.word) },
        when: afterFlip,
        onFail: fail,
      })
    }, fail)
    return () => {
      disposed = true
      stop() // frees the GPU, drops the context, removes every listener and observer
    }
  }, [live])

  const alt = `${profile.name} in profile, drawn as a psychedelic poster: copies of his head nested into the ear in bands of colour, with the word enigmatic lettered around them`

  return (
    <section ref={hero} aria-labelledby="life-title" className="relative h-[100svh] min-h-[560px] overflow-hidden">
      <div ref={box} className="absolute inset-0">
        {live ? (
          <canvas ref={canvas} role="img" aria-label={alt} className="absolute inset-0 block h-full w-full" />
        ) : (
          <div className="absolute" style={{ left: 'var(--px)', top: 'var(--py)', width: 'var(--pw)', height: 'var(--ph)' }}>
            <Photo path={STILL} alt={alt} loading="eager" fetchPriority="high" className="h-full w-full" />
          </div>
        )}
      </div>

      <div className="pointer-events-none relative z-10 mx-auto h-full max-w-[1600px] px-5 md:px-10">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.8)} className="label absolute left-5 top-20 !text-fg md:left-10 md:top-24">
          Life <span className="text-muted">— Vol. II</span>
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.9)} className="label absolute right-5 top-20 hidden text-right md:right-10 md:top-24 md:block">
          Off the clock
          <br />
          <span className="!text-fg">Harare — Cape Town</span>
        </motion.p>

        {/* Wide screens: the copy on the left, beside the poster. Tall screens: above it. */}
        <div className="absolute inset-x-5 top-28 max-w-[26rem] md:inset-x-10 md:top-36 landscape:md:top-auto landscape:md:bottom-[20%] landscape:lg:max-w-[min(28vw,30rem)]">
          <h1 id="life-title" className="wide text-[clamp(3.4rem,7.2vw,8.5rem)] text-fg">
            <RiseLine delay={0.3}>
              Life<span className="text-life-red">.</span>
            </RiseLine>
          </h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={lux(1.2, 0.6)} className="mt-5 max-w-[34ch] text-[16px] leading-relaxed text-muted md:mt-7 md:text-[17px] [@media(max-height:700px)]:hidden">
            Sport, the story from Harare to Cape Town, and the photographs: everything that is not on the CV.
          </motion.p>
          <motion.ul initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={lux(1.2, 0.75)} className="pointer-events-auto mt-6 flex flex-wrap gap-2 md:mt-8">
            {LIFE_PARTS.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onNavigate('life', p.id)}
                  className="group flex items-center gap-2.5 rounded-full border border-line-2 bg-canvas px-4 py-2.5 text-[11px] font-medium tracking-[0.08em] text-fg uppercase transition-colors duration-500 hover:border-fg"
                >
                  <span className={`h-2 w-2 rounded-full ${p.dot}`} aria-hidden />
                  <Roll>{p.label}</Roll>
                </button>
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.1)} className="absolute inset-x-5 bottom-0 hidden items-end justify-between py-5 md:inset-x-10 md:flex">
          <span className="flex flex-col items-start gap-3">
            <span className="label !text-fg">
              {live ? (
                <>
                  <span className="hidden [@media(hover:hover)]:inline">Move to stir the colours</span>
                  <span className="[@media(hover:hover)]:hidden">Touch to stir the colours</span>
                </>
              ) : (
                'Scroll to read'
              )}
            </span>
            <span className="relative h-8 w-px overflow-hidden bg-fg/20">
              <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-fg" animate={reduce ? undefined : { y: ['-100%', '200%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }} />
            </span>
          </span>
          <span className="mono text-right text-[10px] leading-relaxed tracking-[0.12em] text-fg">
            33.9249° S · 18.4241° E
            <br />
            MMXXVI
          </span>
        </motion.div>
      </div>
    </section>
  )
}
