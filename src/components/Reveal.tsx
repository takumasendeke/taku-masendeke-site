import { motion } from 'motion/react'
import type { ReactNode } from 'react'

/** Apple-style fade-and-rise on first scroll into view. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.8, ease: [0.28, 0.11, 0.32, 1], delay }}
    >
      {children}
    </motion.div>
  )
}

export function SectionHeader({ eyebrow, title, lede, id }: { eyebrow: string; title: string; lede?: string; id?: string }) {
  return (
    <Reveal>
      <header id={id} className="mb-10 max-w-3xl">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="display mt-3 text-[clamp(2rem,5vw,3.5rem)]">{title}</h2>
        {lede && <p className="mt-4 text-[clamp(1.05rem,1.8vw,1.3rem)] leading-relaxed text-ink-2">{lede}</p>}
      </header>
    </Reveal>
  )
}
