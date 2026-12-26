import { motion, useInView, useScroll, useTransform } from 'motion/react'
import { useRef, type ElementType, type ReactNode } from 'react'
import { segment, type SegmentId } from '../data'
import { lux } from '../lib/motion'
import { Loops } from './Loops'
import { IndexTag, PlusRule } from './Marks'
import { SegmentImage } from './SegmentImage'

const VIEW = { once: true, margin: '-8% 0px' } as const

/**
 * Masked line reveal: text rises out of a clipped line box. The box reaches 0.16em below the line,
 * so no descender (the g of "argument") is shaved; half of that is taken back as margin.
 * The box itself is what is watched: the waiting text is clipped away whole, so it never counts as
 * in view and would wait for ever.
 */
export function MaskText({ children, as: Tag = 'span', className = '', delay = 0, duration = 1.3 }: { children: ReactNode; as?: ElementType; className?: string; delay?: number; duration?: number }) {
  const box = useRef<HTMLElement>(null)
  const seen = useInView(box, { ...VIEW, amount: 0.9 })
  return (
    <Tag ref={box} className={`-mb-[0.08em] block overflow-hidden pb-[0.16em] ${className}`}>
      <motion.span className="block" initial={{ y: '125%' }} animate={{ y: seen ? '0%' : '125%' }} transition={lux(duration, delay)}>
        {children}
      </motion.span>
    </Tag>
  )
}

/** One line of display type rising out of its own clipped box as the page mounts (the landing names). */
export function RiseLine({ children, delay, className = '' }: { children: ReactNode; delay: number; className?: string }) {
  return (
    <span className={`block overflow-hidden pb-[0.08em] ${className}`}>
      {/* 125%, not 105%: with the 0.08em of padding under the line, the serifs of a tall k or d
          would otherwise wait in plain sight at the mask's bottom edge before the rise. */}
      <motion.span className="block" initial={{ y: '125%' }} animate={{ y: 0 }} transition={lux(1.6, delay)}>
        {children}
      </motion.span>
    </span>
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
      className={`h-px w-full origin-left ${gold ? 'bg-accent/50' : 'bg-line'} ${className}`}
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
    <div ref={ref} data-photo className={`overflow-hidden bg-surface ${className}`}>
      <motion.div className="h-full w-full" style={{ scale }}>
        {children}
      </motion.div>
    </div>
  )
}

// Loop shade per section: light at the top of the page, deeper further down.
const TONE: Record<string, number> = { '01': 0, '02': 0.45, '03': 0.7, '04': 0.95 }

/**
 * Section header: `01 / Label` over a crosshair hairline, oversized title, optional lede, and the part's photograph beside it.
 * On a vivid page the title takes the wide black face (`wide`) and the loop is a band of colours (`bands`, see `Loops`).
 */
export function SectionHead({ index, label, title, lede, id, segment: seg, aside, bands, wide = false }: { index: string; label: string; title: ReactNode; lede?: string; id?: string; segment?: SegmentId; aside?: ReactNode; bands?: readonly string[]; wide?: boolean }) {
  const s = seg && segment(seg)
  const ref = useRef<HTMLDivElement>(null)
  return (
    <header id={id} className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-6">
        <IndexTag n={index}>{label}</IndexTag>
        {aside && <span className="label">{aside}</span>}
      </div>
      <PlusRule className="mt-4" />
      <div ref={ref} className={`relative isolate ${s ? 'mt-rhythm grid grid-cols-[minmax(0,1fr)] items-end gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16' : ''}`}>
        {s && <Loops target={ref} seed={Number(index) || 0} tone={TONE[index] ?? 0.5} bands={bands} />}
        <div className="relative z-10">
          <MaskText as="h2" className={`${wide ? 'wide text-[clamp(2.75rem,7vw,7rem)]' : 'serif text-[clamp(3rem,8vw,7.5rem)]'} ${s ? '' : 'mt-rhythm'}`}>
            {title}
          </MaskText>
          {lede && (
            <Fade delay={0.15}>
              {/* Wide (vivid) heads keep the lede in ink: the colour bands of the loop pass behind it. */}
              <p className={`mt-8 max-w-2xl text-[17px] leading-[1.75] ${wide ? 'text-fg' : 'text-muted'}`}>{lede}</p>
            </Fade>
          )}
        </div>
        {s && (
          <SettlePlate className="relative z-10 aspect-[4/5] rounded-[1.75rem] md:rounded-[2rem] print:hidden">
            <SegmentImage s={s} />
          </SettlePlate>
        )}
      </div>
    </header>
  )
}
