import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { projects } from '../data'

const STAGES = projects.flagship.stages

/** Steps through Hygiene Hero's state machine; rAF-timed so the 20 s scrub sweeps smoothly. */
export function useHygieneDemo() {
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const p0 = useRef(0)
  p0.current = progress

  useEffect(() => {
    if (!playing) return
    let raf = 0
    const ms = STAGES[index].duration * 1000
    const start = performance.now() - p0.current * ms
    const tick = (now: number) => {
      const p = (now - start) / ms
      if (p >= 1) {
        setProgress(0)
        if (index === STAGES.length - 1) {
          setPlaying(false)
          setIndex(0)
        } else setIndex(index + 1)
        return
      }
      setProgress(p)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, index])

  return {
    stage: STAGES[index],
    index,
    progress,
    playing,
    stages: STAGES,
    toggle: useCallback(() => {
      setIndex((i) => (i === 0 ? 1 : i))
      setPlaying((p) => !p)
    }, []),
    jump: useCallback((i: number) => {
      setIndex(i)
      setProgress(0)
    }, []),
    reset: useCallback(() => {
      setPlaying(false)
      setIndex(0)
      setProgress(0)
    }, []),
  }
}

/**
 * The scrub timer drawn as a watch dial: 60-tick chapter ring, a gold seconds hand
 * that sweeps a full turn across the 20-second scrub, and a register for the state.
 */
export function CalibreDial({ stageId, stageLabel, progress, index, total }: { stageId: string; stageLabel: string; progress: number; index: number; total: number }) {
  const scrub = stageId === 'scrub'
  const done = stageId === 'done'
  const sweep = scrub ? progress : done ? 1 : 0
  const seconds = scrub ? Math.min(20, progress * 20) : done ? 20 : 0
  const R = 46
  const C = 2 * Math.PI * R

  return (
    <div className="relative aspect-square w-full">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none">
        <circle cx="50" cy="50" r="49.6" stroke="rgba(255,255,255,0.16)" strokeWidth="0.15" />
        <circle cx="50" cy="50" r={R} stroke="rgba(255,255,255,0.06)" strokeWidth="0.6" />
        <motion.circle
          cx="50"
          cy="50"
          r={R}
          stroke="#c5a880"
          strokeWidth="0.6"
          strokeDasharray={C}
          transform="rotate(-90 50 50)"
          animate={{ strokeDashoffset: C * (1 - sweep) }}
          transition={scrub ? { duration: 0.05, ease: 'linear' } : { duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        />
        {Array.from({ length: 60 }, (_, i) => {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2
          const major = i % 15 === 0
          const r1 = major ? 39 : i % 5 === 0 ? 40.5 : 42
          return <line key={i} x1={50 + Math.cos(a) * r1} y1={50 + Math.sin(a) * r1} x2={50 + Math.cos(a) * 43.5} y2={50 + Math.sin(a) * 43.5} stroke={major ? '#d8dce3' : 'rgba(216,220,227,0.4)'} strokeWidth={major ? 0.45 : i % 5 === 0 ? 0.3 : 0.15} />
        })}
        {[0, 5, 10, 15].map((s, i) => {
          if (s === 10) return null // the readout sits where "10" would be, as a subdial replaces a numeral
          const a = (i / 4) * Math.PI * 2 - Math.PI / 2
          return (
            <text key={s} x={50 + Math.cos(a) * 34} y={50 + Math.sin(a) * 34 + 1.4} textAnchor="middle" fontSize="3.6" fill="rgba(216,220,227,0.55)" fontFamily="JetBrains Mono Variable, monospace">
              {s === 0 ? '20' : String(s).padStart(2, '0')}
            </text>
          )
        })}
        {/* Register: state index */}
        <circle cx="50" cy="30" r="8" stroke="rgba(255,255,255,0.14)" strokeWidth="0.2" />
        {Array.from({ length: total }, (_, i) => {
          const a = (i / total) * Math.PI * 2 - Math.PI / 2
          return <circle key={i} cx={50 + Math.cos(a) * 6.2} cy={30 + Math.sin(a) * 6.2} r="0.45" fill={i <= index ? '#c5a880' : 'rgba(216,220,227,0.25)'} />
        })}
      </svg>

      <div className="absolute inset-x-0 top-[57%] text-center">
        <p className="label !text-[9px]">Hygiene Hero</p>
        <p className="mono mt-2 text-[clamp(1.6rem,3.4vw,2.6rem)] text-ivory">{seconds.toFixed(1).padStart(4, '0')}</p>
        <p className="label mt-1 !text-[9px] !text-gold">{stageLabel}</p>
      </div>

      {/* Seconds hand */}
      <motion.div className="absolute inset-0" animate={{ rotate: sweep * 360 }} transition={scrub ? { duration: 0.05, ease: 'linear' } : { duration: 1.2, ease: [0.16, 1, 0.3, 1] }}>
        <span className="absolute left-1/2 top-[8%] h-[46%] w-px -translate-x-1/2 bg-gold" />
        <span className="absolute left-1/2 top-[50%] h-[4%] w-px -translate-x-1/2 bg-gold/60" />
      </motion.div>
      <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 border border-gold bg-obsidian" />
    </div>
  )
}
