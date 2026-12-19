import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react'
import { useState } from 'react'

/** Precision dial in the top bar: the gold hand sweeps a full turn across the page. */
export function ScrollDial() {
  const { scrollYProgress } = useScroll()
  const rotate = useTransform(useSpring(scrollYProgress, { stiffness: 120, damping: 30 }), [0, 1], [0, 360])
  const [pct, setPct] = useState(0)
  useMotionValueEvent(scrollYProgress, 'change', (v) => setPct(Math.round(v * 100)))

  return (
    <div className="flex items-center gap-2.5 text-[var(--tb-ink,#f4f4f2)]" role="progressbar" aria-label="Reading progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="relative h-7 w-7">
        <svg viewBox="0 0 28 28" className="absolute inset-0">
          <circle cx="14" cy="14" r="13.5" fill="none" stroke="currentColor" strokeOpacity={0.3} strokeWidth="0.6" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2
            const r1 = i % 3 === 0 ? 10 : 11.2
            return <line key={i} x1={14 + Math.cos(a) * r1} y1={14 + Math.sin(a) * r1} x2={14 + Math.cos(a) * 12.6} y2={14 + Math.sin(a) * 12.6} stroke={i === 0 ? '#c5a880' : 'currentColor'} strokeOpacity={i === 0 ? 1 : 0.55} strokeWidth={i % 3 === 0 ? 0.8 : 0.5} />
          })}
        </svg>
        <motion.div className="absolute inset-0" style={{ rotate }}>
          <span className="absolute left-1/2 top-[4px] h-[10px] w-px -translate-x-1/2 bg-gold" />
        </motion.div>
        <span className="absolute left-1/2 top-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 bg-current" />
      </div>
      <span className="mono hidden w-7 text-[10px] text-[var(--tb-sub,#8e9299)] xl:inline">{String(pct).padStart(3, '0')}</span>
    </div>
  )
}
