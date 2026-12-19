import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { FrostedPortrait } from '../components/FrostedPortrait'
import { profile } from '../data'
import { lux } from '../lib/motion'

const portrait = `${import.meta.env.BASE_URL}media/portrait.jpg`

const Line = ({ children, delay, className = '' }: { children: React.ReactNode; delay: number; className?: string }) => (
  <span className={`block overflow-hidden pb-[0.08em] ${className}`}>
    <motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={lux(1.6, delay)}>
      {children}
    </motion.span>
  </span>
)

/**
 * Editorial portrait cover: a light paper page, the portrait behind fluted frosted glass
 * (WebGL), and the name set large across it in difference blend so it reads on paper and skin.
 */
export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const frost = useRef(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  useMotionValueEvent(scrollYProgress, 'change', (v) => (frost.current = Math.min(1, v * 1.6)))
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.92])
  const lift = useTransform(scrollYProgress, [0, 1], [0, -90])
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, 0])
  const dim = useTransform(scrollYProgress, [0, 1], [0, 0.55])

  return (
    <section ref={ref} id="cover" className="sticky top-0 h-[100svh] min-h-[640px] overflow-hidden bg-canvas text-fg">
      {/* Portrait */}
      <motion.div style={{ scale }} className="absolute inset-x-0 top-16 bottom-16 flex items-center justify-center md:top-20 md:bottom-20">
        <motion.div
          initial={{ clipPath: 'inset(100% 0 0 0)' }}
          animate={{ clipPath: 'inset(0% 0 0 0)' }}
          transition={lux(1.8, 0.1)}
          className="aspect-[4/5] h-auto max-h-full w-[min(82vw,560px)] md:h-full md:w-auto"
        >
          <FrostedPortrait src={portrait} alt={`Portrait of ${profile.name}`} frostRef={frost} className="h-full w-full bg-[#e9e9e6]" />
        </motion.div>
      </motion.div>

      {/* Name, set across the portrait */}
      <motion.h1 style={{ y: lift }} className="pointer-events-none absolute inset-x-0 top-0 bottom-0 mx-auto max-w-[1600px] px-5 text-[#f4f4f2] mix-blend-difference md:px-10">
        <span className="sr-only">{profile.name}</span>
        <span aria-hidden className="editorial absolute left-5 top-[19%] text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:left-10 md:top-[16%]">
          <Line delay={0.55}>Takudzwa</Line>
        </span>
        <span aria-hidden className="editorial absolute right-5 bottom-[17%] text-right text-[clamp(3.4rem,12.5vw,13rem)] leading-[0.85] md:right-10 md:bottom-[14%]">
          <Line delay={0.75} className="text-[0.22em] italic tracking-[0.02em]">
            Antony
          </Line>
          <Line delay={0.7}>Masendeke</Line>
        </span>
      </motion.h1>

      {/* Dims as the page slides up over it */}
      <motion.div aria-hidden style={{ opacity: dim }} className="pointer-events-none absolute inset-0 z-10 bg-night" />

      {/* Corner furniture */}
      <motion.div style={{ opacity: fade }} className="pointer-events-none absolute inset-0 mx-auto max-w-[1600px] px-5 md:px-10">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1)} className="label absolute left-5 top-20 text-muted md:left-10 md:top-24">
          <span className="text-fg">Monograph</span> — Vol. I
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.1)} className="label absolute right-5 top-20 text-right text-muted md:right-10 md:top-24">
          {profile.title}
          <br />
          <span className="text-fg">Cape Town</span>
        </motion.p>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.4)} className="absolute inset-x-5 bottom-0 flex items-end justify-between py-5 sm:grid sm:grid-cols-[1fr_auto_1fr] md:inset-x-10">
          <span className="mono hidden text-[10px] tracking-[0.12em] text-muted sm:inline">33.9249° S · 18.4241° E</span>
          <span className="flex flex-col items-start gap-3 sm:items-center">
            <span className="label text-muted">
              <span className="hidden [@media(hover:hover)]:inline">Move to clear the glass</span>
              <span className="[@media(hover:hover)]:hidden">Touch to clear the glass</span>
            </span>
            <span className="relative h-8 w-px overflow-hidden bg-fg/15">
              <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-fg" animate={{ y: ['-100%', '200%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }} />
            </span>
          </span>
          <span className="mono text-right text-[10px] tracking-[0.12em] text-muted">MMXXVI</span>
        </motion.div>
      </motion.div>
    </section>
  )
}
