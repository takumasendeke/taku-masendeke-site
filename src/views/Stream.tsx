import { Calendar, Camera, Lock, MapPin } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Heatmap } from '../components/Heatmap'
import { ASPECT, Plate } from '../components/Plate'
import { SectionHeader } from '../components/Reveal'
import { Sheet } from '../components/Sheet'
import { Txt } from '../components/Txt'
import { profile, stream, type StreamCategory, type StreamEntry } from '../data'
import { spring } from '../lib/motion'

const FILTERS: ('All' | StreamCategory)[] = ['All', 'Photography', 'Training & Physique', 'Hardware & Lab', 'Life']

const fmt = (d: string) => new Date(d).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })

function Lightbox({ entry, onClose }: { entry: StreamEntry | null; onClose: () => void }) {
  return (
    <Sheet open={!!entry} onOpenChange={(o) => !o && onClose()} title={entry?.title ?? 'Entry'}>
      {entry && (
        <div className="px-4 pt-3 sm:px-6">
          <div className="mx-auto overflow-hidden rounded-[20px]" style={{ aspectRatio: ASPECT[entry.aspect], maxHeight: '62dvh' }}>
            <Plate entry={entry} />
          </div>
          <div className="mx-auto mt-5 max-w-xl">
            <div className="flex items-center gap-2">
              <p className="eyebrow">{entry.category}</p>
              {entry.private && (
                <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-ink">
                  <Lock className="h-3 w-3" strokeWidth={1.5} /> Private
                </span>
              )}
            </div>
            <h3 className="mt-1.5 text-[24px] font-semibold tracking-tight">{entry.title}</h3>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-2">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
                {fmt(entry.date)}
              </span>
              {entry.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {entry.location}
                </span>
              )}
              {entry.gear && (
                <span className="flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <Txt>{entry.gear}</Txt>
                </span>
              )}
            </div>
            {entry.metrics && (
              <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl bg-hairline" style={{ gridTemplateColumns: `repeat(${Math.min(entry.metrics.length, 3)}, minmax(0, 1fr))` }}>
                {entry.metrics.map((m) => (
                  <div key={m.label} className="bg-elevated p-3.5">
                    <dt className="text-[11px] uppercase tracking-[0.08em] text-ink-3">{m.label}</dt>
                    <dd className="mt-1 text-[17px] font-semibold tabular-nums">{m.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <p className="mt-5 text-[16px] leading-relaxed text-ink-2">
              <Txt>{entry.caption}</Txt>
            </p>
          </div>
        </div>
      )}
    </Sheet>
  )
}

export function Stream({ unlocked, anchor }: { unlocked: boolean; anchor?: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  const [open, setOpen] = useState<StreamEntry | null>(null)

  const entries = useMemo(
    () =>
      stream.entries
        .filter((e) => unlocked || !e.private)
        .filter((e) => filter === 'All' || e.category === filter)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [filter, unlocked],
  )

  useEffect(() => {
    if (!anchor) return
    const e = stream.entries.find((x) => x.id === anchor && (unlocked || !x.private))
    if (e) setOpen(e)
  }, [anchor, unlocked])

  return (
    <div className="mx-auto max-w-6xl px-4 pb-dock pt-28 sm:px-6">
      <SectionHeader eyebrow="The Stream" title="Captured, not curated for anyone." lede="Photographs, training sessions, bench work and life — in date order. No likes, no comments." />

      <div className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`relative shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${filter === f ? 'text-obsidian' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--color-hairline)] hover:text-ink'}`}
          >
            {filter === f && <motion.span layoutId="stream-filter" transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{f}</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {filter === 'Training & Physique' && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={spring} className="overflow-hidden">
            <div className="surface mb-6 overflow-x-auto rounded-[24px] p-6 no-scrollbar">
              <p className="eyebrow mb-4">52-week training log</p>
              <Heatmap sessions={profile.training.sessions} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div layout className="columns-2 gap-3 sm:gap-4 lg:columns-3">
        <AnimatePresence mode="popLayout">
          {entries.map((e) => (
            <motion.button
              layout
              key={e.id}
              type="button"
              onClick={() => setOpen(e)}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={spring}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              className="group relative mb-3 block w-full break-inside-avoid overflow-hidden rounded-[20px] text-left shadow-[inset_0_0_0_1px_var(--color-hairline)] sm:mb-4"
              style={{ aspectRatio: ASPECT[e.aspect] }}
              aria-label={e.title}
            >
              <Plate entry={e} />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent p-4 pt-14 opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                <p className="text-[14px] font-semibold leading-tight">{e.title}</p>
                <p className="mt-0.5 text-[12px] text-white/60">
                  {new Date(e.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })} · {e.category}
                </p>
              </div>
              {e.private && (
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-medium backdrop-blur-md">
                  <Lock className="h-3 w-3" strokeWidth={1.5} /> Private
                </span>
              )}
            </motion.button>
          ))}
        </AnimatePresence>
      </motion.div>

      {entries.length === 0 && <p className="py-20 text-center text-ink-3">Nothing here yet.</p>}

      <Lightbox entry={open} onClose={() => setOpen(null)} />
    </div>
  )
}
