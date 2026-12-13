import { motion, useScroll, useTransform } from 'motion/react'
import { useRef, type ElementType, type ReactNode } from 'react'
import { lux } from '../lib/motion'

const VIEW = { once: true, margin: '-8% 0px' } as const

/** Masked line reveal: text rises out of a clipped line box. */
export function MaskText({ children, as: Tag = 'span', className = '', delay = 0, duration = 1.3 }: { children: ReactNode; as?: ElementType; className?: string; delay?: number; duration?: number }) {
  return (
    <Tag className={`block overflow-hidden pb-[0.08em] ${className}`}>
      <motion.span className="block" initial={{ y: '105%' }} whileInView={{ y: '0%' }} viewport={VIEW} transition={lux(duration, delay)}>
        {children}
      </motion.span>
    </Tag>
  )
}

/** Clip-path wipe, bottom → top. For blocks larger than a line. */
export function Wipe({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ clipPath: 'inset(0 0 100% 0)', y: 24 }} whileInView={{ clipPath: 'inset(0 0 0% 0)', y: 0 }} viewport={VIEW} transition={lux(1.4, delay)}>
      {children}
    </motion.div>
  )
}

export function Fade({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={VIEW} transition={lux(1.2, delay)}>
      {children}
    </motion.div>
  )
}

/** 1px hairline that draws from the left. */
export function Rule({ className = '', delay = 0, gold = false }: { className?: string; delay?: number; gold?: boolean }) {
  return (
    <motion.div
      aria-hidden
      className={`h-px w-full origin-left ${gold ? 'bg-gold/50' : 'bg-hairline'} ${className}`}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={VIEW}
      transition={lux(1.6, delay)}
    />
  )
}

/** Image that settles from 1.06 → 1.0 as it scrolls through the viewport. */
export function SettlePlate({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'center center'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1.06, 1])
  return (
    <div ref={ref} className={`overflow-hidden ${className}`}>
      <motion.div className="h-full w-full" style={{ scale }}>
        {children}
      </motion.div>
    </div>
  )
}

/** Section header: index · label, oversized serif title, optional lede. */
export function SectionHead({ index, label, title, lede, id }: { index: string; label: string; title: ReactNode; lede?: string; id?: string }) {
  return (
    <header id={id} className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-6">
        <p className="label">
          <span className="mono mr-4 text-gold">{index}</span>
          {label}
        </p>
      </div>
      <Rule className="mt-5" />
      <MaskText as="h2" className="serif mt-10 text-[clamp(3rem,8vw,7.5rem)]">
        {title}
      </MaskText>
      {lede && (
        <Fade delay={0.15}>
          <p className="mt-8 max-w-2xl text-[17px] leading-[1.75] text-rhodium">{lede}</p>
        </Fade>
      )}
    </header>
  )
}
