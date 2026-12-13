import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { Guilloche } from '../components/Guilloche'
import { profile } from '../data'
import { lux } from '../lib/motion'

const Line = ({ children, delay }: { children: string; delay: number }) => (
  <span className="block overflow-hidden pb-[0.06em]">
    <motion.span className="block" initial={{ y: '105%' }} animate={{ y: 0 }} transition={lux(1.6, delay)}>
      {children}
    </motion.span>
  </span>
)

export function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, 160])
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0])
  const rotate = useTransform(scrollYProgress, [0, 1], [0, 24])

  return (
    <section ref={ref} id="cover" className="relative flex h-[100svh] min-h-[640px] flex-col overflow-hidden border-b border-hairline">
      {/* Studio lighting: one soft key light from above, nothing else. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(216,220,227,0.09),transparent_70%)]" />
      <motion.div style={{ rotate, opacity: fade }} className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(120vh,110vw)] -translate-x-1/2 -translate-y-1/2">
        <Guilloche className="h-full w-full" />
      </motion.div>

      <motion.div style={{ y, opacity: fade }} className="relative mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-center px-5 pt-16 md:px-10">
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 0.2)} className="label mb-10 text-center">
          <span className="text-gold">Monograph</span> — Vol. I
        </motion.p>
        <h1 className="serif text-center text-[clamp(3.6rem,13vw,13rem)] leading-[0.88]">
          <Line delay={0.35}>Takudzwa Antony</Line>
          <Line delay={0.5}>Masendeke</Line>
        </h1>
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={lux(2, 0.9)} className="mx-auto mt-12 h-px w-40 bg-gold/70" />
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={lux(1.4, 1.1)} className="mt-8 text-center text-[12px] font-medium tracking-[0.32em] text-steel uppercase">
          {profile.title} — Cape Town
        </motion.p>
      </motion.div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1.4, 1.4)} className="relative mx-auto grid w-full max-w-[1600px] grid-cols-3 items-end border-t border-hairline px-5 py-5 md:px-10">
        <span className="mono text-[10px] tracking-[0.12em] text-rhodium">33.9249° S · 18.4241° E</span>
        <span className="flex flex-col items-center gap-3">
          <span className="label">Scroll</span>
          <span className="relative h-10 w-px overflow-hidden bg-hairline">
            <motion.span className="absolute inset-x-0 top-0 h-1/2 bg-gold" animate={{ y: ['-100%', '200%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: [0.16, 1, 0.3, 1] }} />
          </span>
        </span>
        <span className="mono text-right text-[10px] tracking-[0.12em] text-rhodium">MMXXVI</span>
      </motion.div>
    </section>
  )
}
