import { motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { projects } from '../data'

const STAGES = projects.flagship.stages

const COLOR: Record<string, string> = {
  idle: 'rgba(255,255,255,0.18)',
  detect: '#f5f5f7',
  wet: '#2997ff',
  soap: '#ffd60a',
  scrub: '#64d2ff',
  rinse: '#2997ff',
  done: '#30d158',
}

/**
 * Drives the Hygiene Hero state-machine demo. Progress within the current stage is
 * tracked with rAF so the 20-second scrub ring fills smoothly.
 */
export function useHygieneDemo({ autoplay = false, speed = 1 } = {}) {
  const [index, setIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(autoplay)
  const startRef = useRef(0)

  useEffect(() => {
    if (!playing) return
    let raf = 0
    startRef.current = performance.now() - progress * STAGES[index].duration * 1000 / speed
    const tick = (now: number) => {
      const p = (now - startRef.current) / ((STAGES[index].duration * 1000) / speed)
      if (p >= 1) {
        setProgress(0)
        setIndex((i) => (i + 1) % STAGES.length)
        if (index === STAGES.length - 1 && !autoplay) setPlaying(false)
        return
      }
      setProgress(p)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, index, speed, autoplay])

  const jump = useCallback((i: number) => {
    setIndex(i)
    setProgress(0)
  }, [])
  const start = useCallback(() => {
    setIndex((i) => (i === 0 ? 1 : i))
    setPlaying(true)
  }, [])
  const reset = useCallback(() => {
    setPlaying(false)
    setIndex(0)
    setProgress(0)
  }, [])

  return { stage: STAGES[index], index, progress, playing, setPlaying, jump, start, reset, stages: STAGES }
}

/** The LED progress ring at the heart of Hygiene Hero, rendered as SVG. */
export function HygieneRing({ stageId, progress, size = 220 }: { stageId: string; progress: number; size?: number }) {
  const r = 44
  const c = 2 * Math.PI * r
  const color = COLOR[stageId] ?? COLOR.idle
  const filled = stageId === 'scrub' ? progress : stageId === 'done' ? 1 : stageId === 'idle' ? 0 : 1
  const pulse = stageId === 'wet' || stageId === 'rinse' || stageId === 'detect'
  const seconds = stageId === 'scrub' ? Math.max(0, Math.ceil(20 - progress * 20)) : null
  const leds = 24

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <motion.div
        className="absolute inset-[12%] rounded-full blur-2xl"
        animate={{ backgroundColor: color, opacity: stageId === 'idle' ? 0.05 : pulse ? [0.12, 0.28, 0.12] : 0.22 }}
        transition={pulse ? { duration: 1.6, repeat: Infinity } : { duration: 0.6 }}
      />
      <svg viewBox="0 0 100 100" className="relative h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="5" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ stroke: color, strokeDashoffset: c * (1 - filled) }}
          transition={stageId === 'scrub' ? { duration: 0.1, ease: 'linear' } : { duration: 0.5 }}
        />
        {Array.from({ length: leds }, (_, i) => {
          const a = (i / leds) * Math.PI * 2
          const lit = i / leds < filled
          return <circle key={i} cx={50 + Math.cos(a) * 36} cy={50 + Math.sin(a) * 36} r="1.1" fill={lit ? color : 'rgba(255,255,255,0.12)'} />
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {seconds !== null ? (
          <span className="text-[clamp(2rem,6vw,3rem)] font-semibold tabular-nums tracking-tight">{seconds}</span>
        ) : (
          <span className="text-[15px] font-semibold" style={{ color: stageId === 'idle' ? 'var(--color-ink-3)' : color }}>
            {STAGES.find((s) => s.id === stageId)?.label}
          </span>
        )}
        {seconds !== null && <span className="text-[11px] uppercase tracking-[0.12em] text-ink-3">seconds</span>}
      </div>
    </div>
  )
}
