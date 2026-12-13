import { ArrowRight, ArrowUpRight, ChevronDown, Radio } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useRef, useState } from 'react'
import { HygieneRing, useHygieneDemo } from '../components/HygieneRing'
import { Heatmap } from '../components/Heatmap'
import { Plate } from '../components/Plate'
import { Reveal } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { profile, projects, stream, wiki } from '../data'
import type { View } from '../lib/useHashRoute'

/** Hairline polar radiation pattern of a directional antenna — the hero's only ornament. */
function RadiationPattern() {
  const lobe = (gain: number, width: number, angle: number) => {
    const pts: string[] = []
    for (let t = -Math.PI; t <= Math.PI; t += 0.02) {
      const g = gain * Math.pow(Math.max(Math.cos((t - angle) / width), 0), 3)
      pts.push(`${50 + Math.cos(t) * g},${50 + Math.sin(t) * g}`)
    }
    return pts.join(' ')
  }
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
      {[10, 20, 30, 40, 50].map((r) => (
        <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.12" />
      ))}
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1={50 - Math.cos((a * Math.PI) / 180) * 50} y1={50 - Math.sin((a * Math.PI) / 180) * 50} x2={50 + Math.cos((a * Math.PI) / 180) * 50} y2={50 + Math.sin((a * Math.PI) / 180) * 50} stroke="rgba(255,255,255,0.035)" strokeWidth="0.12" />
      ))}
      <motion.polygon
        points={lobe(46, 0.55, 0)}
        fill="rgba(41,151,255,0.05)"
        stroke="rgba(41,151,255,0.5)"
        strokeWidth="0.18"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 2.4, ease: [0.28, 0.11, 0.32, 1] }}
      />
      <polygon points={lobe(12, 0.5, Math.PI)} fill="none" stroke="rgba(41,151,255,0.25)" strokeWidth="0.15" />
      <polygon points={lobe(9, 0.35, Math.PI / 2.2)} fill="none" stroke="rgba(41,151,255,0.18)" strokeWidth="0.12" />
      <polygon points={lobe(9, 0.35, -Math.PI / 2.2)} fill="none" stroke="rgba(41,151,255,0.18)" strokeWidth="0.12" />
    </svg>
  )
}

function Hero() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1, 0.86])
  const opacity = useTransform(scrollYProgress, [0, 0.75], [1, 0])
  const y = useTransform(scrollYProgress, [0, 1], [0, -80])
  const blur = useTransform(scrollYProgress, [0, 0.8], ['blur(0px)', 'blur(10px)'])
  const patternRot = useTransform(scrollYProgress, [0, 1], [0, 18])
  const patternScale = useTransform(scrollYProgress, [0, 1], [1, 1.25])

  return (
    <section ref={ref} className="relative h-[100svh] min-h-[560px] overflow-hidden">
      <motion.div style={{ rotate: patternRot, scale: patternScale }} className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[150vmin] -translate-x-1/2 -translate-y-1/2 opacity-80">
        <RadiationPattern />
      </motion.div>
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-obsidian" />
      <motion.div style={{ scale, opacity, y, filter: blur }} className="relative flex h-full flex-col items-center justify-center px-6 text-center">
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.8 }} className="eyebrow">
          {profile.location}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 1, ease: [0.28, 0.11, 0.32, 1] }}
          className="display mt-5 max-w-5xl text-[clamp(2.75rem,9vw,7.5rem)]"
        >
          Takudzwa Antony
          <br />
          Masendeke
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 1, ease: [0.28, 0.11, 0.32, 1] }}
          className="display mt-4 text-[clamp(1.6rem,4.5vw,3.25rem)] text-ink-2"
        >
          {profile.title}
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 1 }} className="mt-6 max-w-xl text-[clamp(1rem,1.6vw,1.2rem)] leading-relaxed text-ink-2">
          {profile.tagline}
        </motion.p>
      </motion.div>
      <motion.div style={{ opacity }} className="absolute inset-x-0 bottom-28 flex justify-center">
        <motion.span animate={{ y: [0, 6, 0] }} transition={{ duration: 2.2, repeat: Infinity }}>
          <ChevronDown className="h-5 w-5 text-ink-3" strokeWidth={1.5} />
        </motion.span>
      </motion.div>
    </section>
  )
}

function Tile({ className = '', children, onClick, label }: { className?: string; children: React.ReactNode; onClick?: () => void; label?: string }) {
  const Comp = onClick ? motion.button : motion.div
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={label}
      whileHover={onClick ? { scale: 1.012 } : undefined}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className={`surface relative overflow-hidden rounded-[28px] p-6 text-left sm:p-7 ${className}`}
    >
      {children}
    </Comp>
  )
}

function FlagshipTile({ onOpen }: { onOpen: () => void }) {
  const demo = useHygieneDemo({ autoplay: true, speed: 4 })
  const f = projects.flagship
  return (
    <Tile className="flex min-h-[420px] flex-col md:col-span-2 md:row-span-2">
      <p className="eyebrow">Featured build</p>
      <h3 className="display mt-2 text-[clamp(2rem,4vw,3rem)]">{f.name}</h3>
      <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ink-2">{f.tagline} An embedded system that teaches children to wash their hands properly.</p>
      <div className="flex flex-1 items-center justify-center py-6">
        <HygieneRing stageId={demo.stage.id} progress={demo.progress} size={210} />
      </div>
      <div className="flex items-end justify-between gap-4">
        <p className="text-[13px] text-ink-3">
          <span className="text-ink-2">{demo.stage.label}</span> — {demo.stage.caption}
        </p>
        <button type="button" onClick={onOpen} className="flex shrink-0 items-center gap-1 text-[14px] font-medium text-signal">
          Explore <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>
    </Tile>
  )
}

function TimelineTile({ onOpen }: { onOpen: (anchor: string) => void }) {
  const chapters = wiki.chapters
  const [i, setI] = useState(chapters.length - 1)
  const c = chapters[i]
  return (
    <Tile className="flex flex-col md:col-span-2">
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">The Archive</p>
        <button type="button" onClick={() => onOpen(c.id)} className="flex items-center gap-1 text-[13px] font-medium text-signal">
          Read chapter <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>
      <motion.div key={c.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} className="mt-3 min-h-[88px]">
        <h3 className="text-[22px] font-semibold tracking-tight">{c.title}</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
          <Txt>{c.lede}</Txt>
        </p>
      </motion.div>
      <div className="mt-5">
        <input
          type="range"
          min={0}
          max={chapters.length - 1}
          step={1}
          value={i}
          onChange={(e) => setI(+e.target.value)}
          aria-label="Life chapter"
          className="w-full accent-[#f5f5f7]"
        />
        <div className="mt-2 grid text-[11px] text-ink-3" style={{ gridTemplateColumns: `repeat(${chapters.length}, 1fr)` }}>
          {chapters.map((ch, idx) => (
            <button key={ch.id} type="button" onClick={() => setI(idx)} className={`truncate ${idx === 0 ? 'text-left' : idx === chapters.length - 1 ? 'text-right' : 'text-center'} ${idx === i ? 'text-ink' : ''}`}>
              {ch.title.split(' ')[0].replace('&', '')}
            </button>
          ))}
        </div>
      </div>
    </Tile>
  )
}

export function Overview({ go }: { go: (v: View, anchor?: string) => void }) {
  const latest = [...stream.entries].filter((e) => !e.private).sort((a, b) => b.date.localeCompare(a.date))[0]
  const b = profile.training.benchmarks

  return (
    <div>
      <Hero />
      <section className="mx-auto max-w-6xl px-4 pb-dock sm:px-6">
        <Reveal>
          <p className="eyebrow mb-5">Overview</p>
        </Reveal>
        <Reveal delay={0.05}>
          <div className="grid auto-rows-[minmax(200px,auto)] grid-cols-1 gap-4 md:grid-cols-4">
            <FlagshipTile onOpen={() => go('engineering', 'hygiene-hero')} />

            <Tile className="md:col-span-2">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-signal" strokeWidth={1.5} />
                <p className="eyebrow">Current focus</p>
              </div>
              <ul className="mt-4 space-y-2.5">
                {profile.currentFocus.map((f) => (
                  <li key={f} className="flex items-center gap-3 text-[17px] font-medium tracking-tight">
                    <span className="h-1 w-1 rounded-full bg-ink-3" />
                    {f}
                  </li>
                ))}
              </ul>
            </Tile>

            {latest && (
              <Tile onClick={() => go('stream', latest.id)} label={`Latest capture: ${latest.title}`} className="!p-0 md:col-span-1">
                <div className="absolute inset-0">
                  <Plate entry={latest} />
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-5 pt-16">
                  <p className="eyebrow !text-white/60">Latest capture</p>
                  <p className="mt-1 text-[15px] font-semibold">{latest.title}</p>
                  <p className="text-[12px] text-white/60">
                    {new Date(latest.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })} · {latest.location}
                  </p>
                </div>
              </Tile>
            )}

            <Tile className="md:col-span-1">
              <p className="eyebrow">Benchmarks</p>
              <dl className="mt-4 space-y-3">
                {b.map((x) => (
                  <div key={x.label} className="flex items-baseline justify-between border-b border-hairline pb-2 last:border-0">
                    <dt className="text-[13px] text-ink-2">{x.label}</dt>
                    <dd className="text-[17px] font-semibold tabular-nums">
                      {x.value}
                      {x.unit && <span className="ml-1 text-[12px] font-normal text-ink-3">{x.unit}</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </Tile>

            <Tile className="md:col-span-2">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Training consistency</p>
                <button type="button" onClick={() => go('stream')} className="text-[13px] font-medium text-signal">
                  Log →
                </button>
              </div>
              <div className="mt-5 overflow-hidden">
                <Heatmap sessions={profile.training.sessions} weeks={30} />
              </div>
            </Tile>

            <TimelineTile onOpen={(a) => go('archive', a)} />
          </div>
        </Reveal>
      </section>
    </div>
  )
}
