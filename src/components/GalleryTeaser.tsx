import { ArrowUpRight } from 'lucide-react'
import type { StreamEntry } from '../data'
import { Photo } from './Photo'

export type Origin = { x: number; y: number }

/**
 * The view-more teaser: a dark panel with a fan of the photographs still to come.
 * Hovering spreads the fan; clicking opens the full gallery from the point clicked.
 */
export function GalleryTeaser({ entries, total, onOpen }: { entries: StreamEntry[]; total: number; onOpen: (o: Origin) => void }) {
  const fan = entries.filter((e) => e.image).slice(0, 5)
  const mid = (fan.length - 1) / 2
  return (
    <button
      type="button"
      onClick={(ev) => onOpen({ x: ev.clientX, y: ev.clientY })}
      data-gallery-teaser
      data-cursor="Open"
      className="group relative mt-rhythm grid w-full print:hidden overflow-hidden rounded-[1.75rem] bg-night text-left text-white md:min-h-[440px] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:rounded-[2.25rem]"
    >
      <span className="relative z-10 flex flex-col justify-between gap-10 p-8 md:p-14">
        <span className="label !text-white/50">The full stream</span>
        <span>
          <span className="serif block text-[clamp(2.6rem,5vw,5rem)] leading-[0.95]">
            {total} plates.
            <br />
            <span className="text-white/60">{total - 6} more to see.</span>
          </span>
          <span className="mt-8 inline-flex h-12 items-center gap-3 rounded-full bg-white pl-6 pr-2 text-[12px] font-medium tracking-[0.08em] text-night uppercase">
            View all photographs
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white transition-transform duration-700 ease-lux group-hover:rotate-45">
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </span>
          </span>
        </span>
      </span>
      <span className="relative block h-[300px] md:h-auto" aria-hidden>
        {fan.map((e, i) => {
          const d = i - mid
          return (
            <span
              key={e.id}
              className="absolute left-1/2 top-1/2 block w-[38%] max-w-[230px] overflow-hidden rounded-2xl bg-white/5 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)] ring-1 ring-white/10 transition-transform duration-[1.1s] ease-lux [transform:translate(calc(-50%+var(--x0)),-50%)_rotate(var(--r0))] group-hover:[transform:translate(calc(-50%+var(--x1)),calc(-50%+var(--y1)))_rotate(var(--r1))]"
              style={{
                aspectRatio: '3 / 4',
                zIndex: 10 - Math.abs(Math.round(d)),
                ['--x0' as string]: `${d * 14}%`,
                ['--r0' as string]: `${d * 5}deg`,
                ['--x1' as string]: `${d * 50}%`,
                ['--y1' as string]: `${Math.abs(d) * 6}%`,
                ['--r1' as string]: `${d * 9}deg`,
              }}
            >
              <Photo path={e.image ?? ''} alt="" className="h-full w-full object-cover" />
            </span>
          )
        })}
      </span>
    </button>
  )
}
