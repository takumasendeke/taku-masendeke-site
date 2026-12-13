import { motion } from 'motion/react'
import { useMemo } from 'react'

/**
 * Engraved guilloché rosette: bands of phase-shifted sine rings drawn in 1px lines,
 * producing the moiré of a turned dial. It also reads as a polar radiation plot.
 */
export function Guilloche({ className = '' }: { className?: string }) {
  const bands = useMemo(() => {
    const spec = [
      { R: 44, A: 2.2, waves: 36, copies: 18 },
      { R: 33, A: 3.2, waves: 24, copies: 16 },
      { R: 20, A: 3.6, waves: 12, copies: 14 },
    ]
    return spec.map(({ R, A, waves, copies }) =>
      Array.from({ length: copies }, (_, c) => {
        const phase = (c / copies) * ((Math.PI * 2) / waves)
        let d = ''
        for (let i = 0; i <= 720; i++) {
          const t = (i / 720) * Math.PI * 2
          const r = R + A * Math.sin(waves * t + phase * waves)
          d += `${i ? 'L' : 'M'}${(50 + r * Math.cos(t)).toFixed(2)},${(50 + r * Math.sin(t)).toFixed(2)}`
        }
        return d + 'Z'
      }),
    )
  }, [])

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden fill="none">
      <circle cx="50" cy="50" r="49.5" stroke="rgba(197,168,128,0.22)" strokeWidth="0.06" />
      <circle cx="50" cy="50" r="48.2" stroke="rgba(216,220,227,0.08)" strokeWidth="0.05" />
      {Array.from({ length: 60 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2
        const r1 = i % 5 ? 48.4 : 47.4
        return <line key={i} x1={50 + Math.cos(a) * r1} y1={50 + Math.sin(a) * r1} x2={50 + Math.cos(a) * 49.3} y2={50 + Math.sin(a) * 49.3} stroke="rgba(216,220,227,0.22)" strokeWidth={i % 5 ? 0.05 : 0.1} />
      })}
      {bands.map((band, b) => (
        <motion.g key={b} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 3, ease: [0.16, 1, 0.3, 1], delay: 0.4 + b * 0.35 }} style={{ transformOrigin: '50px 50px' }}>
          {band.map((d, i) => (
            <path key={i} d={d} stroke="rgba(216,220,227,0.075)" strokeWidth="0.045" />
          ))}
        </motion.g>
      ))}
    </svg>
  )
}
