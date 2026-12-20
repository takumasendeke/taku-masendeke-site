import { ArrowUpRight, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { StreamCategory, StreamEntry } from '../data'
import { useLenis } from '../lib/lenis'
import { lux, LUX } from '../lib/motion'
import { ASPECT } from '../lib/media'
import { Photo } from './Photo'
import { Plate } from './Plate'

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
      className="group relative mt-rhythm grid w-full overflow-hidden rounded-[1.75rem] bg-night text-left text-white md:min-h-[440px] md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:rounded-[2.25rem]"
    >
      <span className="relative z-10 flex flex-col justify-between gap-10 p-8 md:p-14">
        <span className="label !text-white/50">The full stream</span>
        <span>
          <span className="serif block text-[clamp(2.6rem,5vw,5rem)] leading-[0.95]">
            {total} plates.
            <br />
            <span className="text-white/45">{total - 6} more to see.</span>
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

const TABS: ('all' | StreamCategory)[] = ['all', 'Life', 'Photography', 'RF & Lab']

/** Every plate on a dark wall, opened like a camera aperture from the point that was clicked. */
export function StreamGallery({
  open,
  origin,
  entries,
  plateNo,
  onClose,
  onPick,
  lightboxOpen,
}: {
  open: boolean
  origin: Origin
  entries: StreamEntry[]
  plateNo: Map<string, number>
  onClose: () => void
  onPick: (e: StreamEntry) => void
  lightboxOpen: boolean
}) {
  const lenis = useLenis()
  const [tab, setTab] = useState<(typeof TABS)[number]>('all')
  const shown = useMemo(() => entries.filter((e) => tab === 'all' || e.category === tab), [entries, tab])
  const tabs = TABS.filter((t) => t === 'all' || entries.some((e) => e.category === t))

  useEffect(() => {
    if (!open) return
    lenis?.stop()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      lenis?.start()
      document.body.style.overflow = prev
    }
  }, [open, lenis])

  useEffect(() => {
    if (!open || lightboxOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [open, lightboxOpen, onClose])

  const at = `${origin.x}px ${origin.y}px`
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="All photographs"
          data-lenis-prevent
          className="fixed inset-0 z-[70] overflow-y-auto bg-night text-white"
          initial={{ clipPath: `circle(0px at ${at})` }}
          animate={{ clipPath: `circle(150vmax at ${at})` }}
          exit={{ clipPath: `circle(0px at ${at})` }}
          transition={{ duration: 1.1, ease: LUX }}
        >
          <header className="sticky top-0 z-10 border-b border-white/10 bg-night/95">
            <div className="mx-auto flex max-w-[1800px] flex-wrap items-center gap-x-8 gap-y-4 px-5 py-5 md:px-10">
              <div className="flex items-baseline gap-4">
                <span className="serif text-[clamp(1.8rem,3vw,2.6rem)] leading-none">The Stream</span>
                <span className="mono text-[12px] text-white/50">{shown.length} plates</span>
              </div>
              <div className="order-3 flex w-full gap-2 overflow-x-auto no-scrollbar md:order-none md:w-auto">
                {tabs.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`relative isolate shrink-0 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${tab === t ? 'border-white text-night' : 'border-white/20 text-white/60 hover:text-white'}`}
                  >
                    {t === 'all' ? 'All' : t}
                    {tab === t && <motion.span layoutId="gallery-tab" transition={lux(0.7)} className="absolute inset-0 -z-10 rounded-full bg-white" />}
                  </button>
                ))}
              </div>
              <button type="button" onClick={onClose} data-autofocus className="ml-auto flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[11px] font-medium tracking-[0.08em] text-night uppercase transition-colors hover:bg-accent hover:text-white">
                Close <X className="h-4 w-4" strokeWidth={1.25} />
              </button>
            </div>
          </header>

          <ol className="mx-auto max-w-[1800px] gap-5 px-5 py-10 sm:columns-2 md:px-10 md:py-14 lg:columns-3 2xl:columns-4">
            {shown.map((e, i) => (
              <motion.li
                key={`${tab}-${e.id}`}
                className="mb-8 break-inside-avoid"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, ease: LUX, delay: 0.35 + Math.min(i, 12) * 0.05 }}
              >
                <button type="button" onClick={() => onPick(e)} data-cursor="View" className="group block w-full text-left">
                  <span className="block overflow-hidden rounded-[1.25rem] bg-white/5" style={{ aspectRatio: ASPECT[e.aspect] }}>
                    <span className="block h-full w-full transition-transform duration-[1.4s] ease-lux group-hover:scale-[1.04]">
                      <Plate entry={e} index={plateNo.get(e.id) ?? 0} />
                    </span>
                  </span>
                  <span className="mt-3 flex items-baseline gap-3">
                    <span className="mono text-[10px] text-accent">{String(plateNo.get(e.id)).padStart(3, '0')}</span>
                    <span className="text-[15px] text-white/90">{e.title}</span>
                    {e.location && <span className="ml-auto truncate text-[12px] text-white/40">{e.location}</span>}
                  </span>
                </button>
              </motion.li>
            ))}
          </ol>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
