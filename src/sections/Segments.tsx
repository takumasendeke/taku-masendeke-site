import { ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { IndexTag, PlusRule } from '../components/Marks'
import { SegmentImage } from '../components/SegmentImage'
import { segments, type Segment } from '../data'
import { lux, pad } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'

// Life's parts each have their colour: the number chip on the card, the band along its foot.
const HUE: Partial<Record<Segment['id'], string>> = { sport: 'bg-life-red', story: 'bg-life-amber', stream: 'bg-life-blue' }

/**
 * The parts of a page, side by side (on Life: Sport, the Life story and the Stream). On wide
 * screens they sit in one row and the one under the pointer (or keyboard focus) opens up while
 * the others narrow; phones get a simple stack.
 */
export function Segments({ onNavigate, mode }: { onNavigate: (m: Mode, anchor?: string) => void; mode: Mode }) {
  const [active, setActive] = useState<number | null>(null)
  const parts = segments.filter((s) => s.mode === mode)
  const face = mode === 'life' ? 'wide' : 'serif'
  return (
    <section id={`${mode}-contents`} className="mx-auto max-w-[1600px] scroll-mt-24 px-5 pt-rhythm pb-rhythm-2 md:px-10">
      <div className="flex items-baseline justify-between gap-6">
        <IndexTag n="00">Contents</IndexTag>
        <span className="mono text-[11px] text-faint">{pad(parts.length)} PARTS</span>
      </div>
      <PlusRule className="mt-4" />
      <ol className="mt-rhythm flex flex-col gap-3 md:h-[min(76vh,760px)] md:flex-row" onMouseLeave={() => setActive(null)}>
        {parts.map((s, i) => {
          const open = active === i
          const dim = active !== null && !open
          return (
            <motion.li
              key={s.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10% 0px' }}
              transition={lux(1.1, i * 0.07)}
              className="relative h-64 min-w-0 md:basis-0 transition-[flex-grow] duration-[900ms] ease-lux sm:h-80 md:h-auto"
              style={{ flexGrow: open ? 4.2 : 1 }}
              onMouseEnter={() => setActive(i)}
            >
              <button
                type="button"
                onClick={() => onNavigate(s.mode, s.anchor)}
                onFocus={() => setActive(i)}
                data-cursor="Explore"
                className="group relative block h-full w-full overflow-hidden rounded-[1.75rem] text-left md:rounded-[2rem]"
              >
                <span className={`absolute inset-0 block bg-surface transition-transform duration-[1.4s] ease-lux ${open ? 'scale-[1.04]' : 'scale-100'}`}>
                  <SegmentImage s={s} />
                </span>
                {/* Legibility wash, stronger on narrowed cards. */}
                <span className={`absolute inset-0 bg-gradient-to-t from-night/80 via-night/20 to-transparent transition-opacity duration-700 ${dim ? 'opacity-100' : 'opacity-80'}`} />
                <span className={`mono absolute left-5 top-5 rounded-full px-3 py-1.5 text-[10px] text-life-ink ${HUE[s.id] ?? 'bg-canvas/90'}`}>{pad(i + 1)}</span>
                {HUE[s.id] && <span aria-hidden className={`absolute inset-x-0 bottom-0 h-1.5 ${HUE[s.id]}`} />}

                {/* Narrowed: the title turns to run up the card. */}
                <span
                  aria-hidden
                  className={`${face} absolute bottom-6 left-1/2 hidden -translate-x-1/2 rotate-180 whitespace-nowrap text-[clamp(1.4rem,1.8vw,2rem)] leading-none text-white transition-opacity duration-500 [writing-mode:vertical-rl] md:block ${dim ? 'opacity-100 delay-200' : 'opacity-0'}`}
                >
                  {s.title}
                </span>
                <span className={`absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white transition-opacity duration-300 md:p-7 ${dim ? 'md:opacity-0' : 'opacity-100'}`}>
                  <span className="min-w-0">
                    <span className={`label block !text-white/75 transition-opacity duration-500 ${dim ? 'md:opacity-0' : 'opacity-100'}`}>{s.kicker}</span>
                    <span className={`${face} mt-2 block truncate text-[clamp(1.5rem,2vw,2.3rem)] leading-none`}>{s.title}</span>
                    <span
                      className={`block max-w-md overflow-hidden text-[14px] leading-relaxed text-white/80 transition-all duration-700 ease-lux md:max-h-0 md:opacity-0 ${open ? 'md:!max-h-24 md:mt-3 md:!opacity-100' : ''} mt-2`}
                    >
                      {s.summary}
                    </span>
                  </span>
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-fg transition-all duration-500 ${open ? 'md:scale-100 md:opacity-100' : 'md:scale-75 md:opacity-0'}`}
                  >
                    <ArrowUpRight className={`h-4 w-4 transition-transform duration-500 ${open ? 'rotate-45' : ''}`} strokeWidth={1.5} />
                  </span>
                </span>
              </button>
            </motion.li>
          )
        })}
      </ol>
    </section>
  )
}
