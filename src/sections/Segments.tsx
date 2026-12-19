import { ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { SettlePlate } from '../components/Reveal'
import { SegmentImage } from '../components/SegmentImage'
import { segments } from '../data'
import { lux, pad } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'

/** The parts of the site, each a large card: the way in, before any detail. */
export function Segments({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  return (
    <section id="segments" className="mx-auto max-w-[1600px] scroll-mt-24 px-5 pb-32 md:px-10 md:pb-48">
      <div className="flex items-end justify-between gap-6 border-b border-line pb-5">
        <p className="label flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-accent" /> Contents
        </p>
        <span className="mono text-[11px] text-faint">{pad(segments.length)} PARTS</span>
      </div>
      <ol className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-14 md:grid-cols-6">
        {segments.map((s, i) => (
          <motion.li
            key={s.id}
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={lux(1.1, (i % 3) * 0.08)}
            className={i < 2 ? 'md:col-span-3' : 'md:col-span-2'}
          >
            <button type="button" onClick={() => onNavigate(s.mode, s.anchor)} data-cursor="Explore" className="group block w-full text-left">
              <SettlePlate className={`relative rounded-[1.75rem] md:rounded-[2rem] ${i < 2 ? 'aspect-[4/3]' : 'aspect-[4/5]'}`}>
                <span className="block h-full w-full transition-transform duration-[1.2s] ease-lux group-hover:scale-[1.05]">
                  <SegmentImage s={s} />
                </span>
                <span className="mono absolute left-5 top-5 rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] text-fg">{pad(i + 1)}</span>
              </SettlePlate>
              <span className="mt-5 flex items-start justify-between gap-6">
                <span>
                  <span className="label block">{s.kicker}</span>
                  <span className="serif mt-2 block text-[clamp(2rem,3.4vw,3.25rem)]">{s.title}</span>
                  <span className="mt-2 block max-w-md text-[14px] leading-relaxed text-muted">{s.summary}</span>
                </span>
                <span className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-2 transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" strokeWidth={1.5} />
                </span>
              </span>
            </button>
          </motion.li>
        ))}
      </ol>
    </section>
  )
}
