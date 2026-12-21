import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Overlay } from '../components/Overlay'
import { Plate } from '../components/Plate'
import { ASPECT } from '../lib/media'
import { Fade, SectionHead, SettlePlate } from '../components/Reveal'
import { GalleryTeaser, type Origin } from '../components/GalleryTeaser'
import { Txt } from '../components/Txt'
import { stream, type StreamCategory, type StreamEntry } from '../data'
import { BANDS } from '../life/palette'
import { lux } from '../lib/motion'
import { useOpened } from '../lib/useOpened'

const TABS: { id: 'all' | StreamCategory; label: string }[] = [
  { id: 'all', label: 'All plates' },
  { id: 'Life', label: 'Life' },
  { id: 'Photography', label: 'Photography' },
  { id: 'RF & Lab', label: 'RF & Lab' },
]
// Each series has its colour (ink text on it): the selected tab's pill and the plates' number chips.
const HUE: Record<StreamCategory, string> = { Life: 'bg-life-red', Photography: 'bg-life-amber', 'RF & Lab': 'bg-life-mint' }
// The full wall loads the first time it is opened (and at idle, with the other overlays: App.tsx).
const StreamGallery = lazy(() => import('../components/StreamGallery').then((m) => ({ default: m.StreamGallery })))

/** Plates shown on the page before the full gallery takes over. */
const PREVIEW = 6
const RATIO: Record<StreamEntry['aspect'], number> = { '4:5': 0.8, '3:4': 0.75, '4:3': 4 / 3, '16:9': 16 / 9 }

const date = (d?: string) => d && new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
// Plates are numbered oldest first; undated ones keep their order in stream.json.
const byDate = (a: StreamEntry, b: StreamEntry) => (a.date ?? '').localeCompare(b.date ?? '')
const plateNo = new Map([...stream.entries].sort(byDate).map((e, i) => [e.id, i + 1]))

function Lightbox({ entry, onClose }: { entry: StreamEntry | null; onClose: () => void }) {
  const e = entry
  return (
    <Overlay open={!!e} onClose={onClose} label={e?.title ?? 'Plate'}>
      {e && (
        <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="flex items-center justify-center bg-canvas p-5 pt-20 md:p-12 lg:pt-12">
            <div className="w-full max-w-[min(100%,calc(80dvh*var(--r)))]" style={{ aspectRatio: ASPECT[e.aspect], ['--r' as string]: RATIO[e.aspect] }}>
              <div className="h-full overflow-hidden rounded-[1.5rem] bg-surface"><Plate entry={e} index={plateNo.get(e.id) ?? 0} /></div>
            </div>
          </div>
          <aside className="relative flex flex-col border-l border-line p-8 md:p-12">
            <button type="button" onClick={onClose} className="absolute right-6 top-6 flex h-10 items-center gap-2 rounded-full bg-fg px-4 text-[11px] font-medium tracking-[0.08em] text-canvas uppercase transition-colors hover:bg-accent">
              Close <X className="h-4 w-4" strokeWidth={1.25} />
            </button>
            <p className="mono mt-10 text-[11px] text-accent">PLATE {String(plateNo.get(e.id)).padStart(3, '0')}</p>
            <h3 className="wide mt-4 text-[clamp(2rem,3.2vw,2.9rem)]">{e.title}</h3>
            <div className="mt-5 flex items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-[11px] font-medium tracking-[0.14em] text-life-ink uppercase ${HUE[e.category] ?? 'bg-surface'}`}>{e.category}</span>
            </div>
            <dl className="mt-10 border-t border-line text-[13px]">
              {[
                ['Date', date(e.date)],
                ['Location', e.location],
                ['Equipment', e.gear],
                ...(e.metrics ?? []).map((m) => [m.label, m.value]),
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr] border-b border-line py-3">
                    <dt className="label !text-[10px] self-center">{k}</dt>
                    <dd className="mono text-[12px] text-fg">
                      <Txt>{v!}</Txt>
                    </dd>
                  </div>
                ))}
            </dl>
            <p className="mt-10 text-[15px] leading-[1.85] text-muted">
              <Txt>{e.caption}</Txt>
            </p>
          </aside>
        </div>
      )}
    </Overlay>
  )
}

export function Stream({ anchor }: { anchor?: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('all')
  const [open, setOpen] = useState<StreamEntry | null>(null)
  const [gallery, setGallery] = useState(false)
  const galleryOpened = useOpened(gallery)
  const [origin, setOrigin] = useState<Origin>({ x: 0, y: 0 })
  const entries = useMemo(
    () =>
      stream.entries
        .filter((e) => tab === 'all' || e.category === tab)
        .sort((a, b) => (a.date && b.date ? b.date.localeCompare(a.date) : (plateNo.get(a.id) ?? 0) - (plateNo.get(b.id) ?? 0))),
    [tab],
  )
  const preview = entries.slice(0, PREVIEW)

  useEffect(() => {
    const e = anchor?.startsWith('plate-') && stream.entries.find((x) => `plate-${x.id}` === anchor)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (e) setOpen(e)
  }, [anchor])

  return (
    <section className="pb-rhythm">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="stream" index="03" label="Photographs & life" title="The Stream" lede="Places, people and bench work. Nothing here is counted, liked or ranked." segment="stream" bands={BANDS.stream} wide />

        <div className="mt-rhythm-2 flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
          {TABS.filter((t) => t.id === 'all' || stream.entries.some((e) => e.category === t.id)).map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`relative isolate shrink-0 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${tab === t.id ? (t.id === 'all' ? 'border-fg text-canvas' : 'border-transparent text-life-ink') : 'border-line-2 text-muted hover:text-fg'}`}>
              {t.label}
              {tab === t.id && <motion.span layoutId="stream-tab" transition={lux(0.8)} className={`absolute inset-0 -z-10 rounded-full ${t.id === 'all' ? 'bg-fg' : HUE[t.id]}`} />}
            </button>
          ))}
        </div>

        <motion.ol layout className="mt-rhythm grid grid-flow-row-dense gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {preview.map((e) => (
              <motion.li
                layout
                key={e.id}
                id={`plate-${e.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={lux(0.8)}
                className="scroll-mt-24"
              >
                <button type="button" onClick={() => setOpen(e)} data-cursor="View" className="group block w-full text-left">
                  <SettlePlate className="relative rounded-[1.5rem] md:rounded-[1.75rem]">
                    <div style={{ aspectRatio: '4 / 3' }} className="transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]">
                      <Plate entry={e} index={plateNo.get(e.id) ?? 0} />
                    </div>
                  </SettlePlate>
                  <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-3">
                    <span className={`mono rounded-full px-2 py-0.5 text-[10px] text-life-ink ${HUE[e.category] ?? 'bg-surface'}`}>{String(plateNo.get(e.id)).padStart(3, '0')}</span>
                    <span className="mono text-[10px] text-faint">{date(e.date)}</span>
                  </div>
                  <p className="wide mt-3 text-[clamp(1.3rem,1.7vw,1.55rem)] leading-[1.02] transition-colors duration-500 group-hover:text-fg-soft">{e.title}</p>
                  <p className="label mt-2 !text-[10px]">{e.category}</p>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ol>
        {entries.length === 0 && (
          <Fade>
            <p className="serif py-20 text-center text-[28px] text-muted">No plates in this series yet.</p>
          </Fade>
        )}
        {entries.length > PREVIEW && <GalleryTeaser entries={entries.slice(PREVIEW)} total={entries.length} onOpen={(o) => (setOrigin(o), setGallery(true))} />}
      </div>
      {galleryOpened && (
        <Suspense fallback={null}>
          <StreamGallery open={gallery} origin={origin} entries={stream.entries} plateNo={plateNo} onClose={() => setGallery(false)} onPick={setOpen} lightboxOpen={!!open} />
        </Suspense>
      )}
      <Lightbox entry={open} onClose={() => setOpen(null)} />
    </section>
  )
}
