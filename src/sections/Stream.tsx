import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Heatmap } from '../components/Heatmap'
import { Overlay } from '../components/Overlay'
import { ASPECT, Plate } from '../components/Plate'
import { Fade, SectionHead, SettlePlate } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { profile, stream, type StreamCategory, type StreamEntry } from '../data'
import { lux } from '../lib/motion'

const TABS: { id: 'all' | StreamCategory; label: string }[] = [
  { id: 'all', label: 'All plates' },
  { id: 'Photography', label: 'Photography' },
  { id: 'Training & Physique', label: 'Training & Physique' },
  { id: 'RF & Lab', label: 'RF & Lab' },
  { id: 'Life', label: 'Life' },
]

const date = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
const plateNo = new Map([...stream.entries].sort((a, b) => a.date.localeCompare(b.date)).map((e, i) => [e.id, i + 1]))

function Telemetry() {
  return (
    <div className="mt-20 grid border-y border-line lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <div className="py-10 lg:border-r lg:border-line lg:pr-12">
        <div className="mb-6 flex items-baseline justify-between">
          <p className="label">Training telemetry · 52 weeks</p>
          <span className="mono text-[10px] text-faint">MON → SUN</span>
        </div>
        <Heatmap sessions={profile.training.sessions} />
      </div>
      <div className="border-t border-line py-10 lg:border-t-0 lg:pl-12">
        <p className="label mb-6">Records</p>
        <dl className="border-t border-line">
          {profile.training.benchmarks.map((b) => (
            <div key={b.label} className="flex items-baseline justify-between border-b border-line py-4">
              <dt className="text-[13px] text-muted">{b.label}</dt>
              <dd className="mono text-[20px] text-fg">
                {b.value}
                {b.unit && <span className="ml-1.5 text-[11px] text-faint">{b.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

function Lightbox({ entry, onClose }: { entry: StreamEntry | null; onClose: () => void }) {
  const e = entry
  return (
    <Overlay open={!!e} onClose={onClose} label={e?.title ?? 'Plate'}>
      {e && (
        <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="flex items-center justify-center bg-canvas p-5 pt-20 md:p-12 lg:pt-12">
            <div className="w-full max-w-[min(100%,calc(80dvh*var(--r)))]" style={{ aspectRatio: ASPECT[e.aspect], ['--r' as string]: e.aspect === '4:5' ? 0.8 : 1.78 }}>
              <div className="h-full overflow-hidden rounded-[1.5rem]"><Plate entry={e} index={plateNo.get(e.id) ?? 0} /></div>
            </div>
          </div>
          <aside className="relative flex flex-col border-l border-line p-8 md:p-12">
            <button type="button" onClick={onClose} className="absolute right-6 top-6 flex h-10 items-center gap-2 rounded-full bg-fg px-4 text-[11px] font-medium tracking-[0.08em] text-canvas uppercase transition-colors hover:bg-accent">
              Close <X className="h-4 w-4" strokeWidth={1.25} />
            </button>
            <p className="mono mt-10 text-[11px] text-accent">PLATE {String(plateNo.get(e.id)).padStart(3, '0')}</p>
            <h3 className="serif mt-4 text-[clamp(2.5rem,4vw,3.5rem)]">{e.title}</h3>
            <div className="mt-4 flex items-center gap-3">
              <span className="label">{e.category}</span>
              {e.private && <span className="label border border-accent/50 px-2 py-0.5 !text-accent">Private</span>}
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

export function Stream({ unlocked, anchor }: { unlocked: boolean; anchor?: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('all')
  const [open, setOpen] = useState<StreamEntry | null>(null)
  const entries = useMemo(
    () =>
      stream.entries
        .filter((e) => unlocked || !e.private)
        .filter((e) => tab === 'all' || e.category === tab)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [tab, unlocked],
  )

  useEffect(() => {
    const e = anchor?.startsWith('plate-') && stream.entries.find((x) => `plate-${x.id}` === anchor && (unlocked || !x.private))
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (e) setOpen(e)
  }, [anchor, unlocked])

  return (
    <section className="border-b border-line py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="stream" index="03" label="Visual & Training Journal" title="The Stream" lede="Photographs, training, bench work and life, in the order they happened. Nothing here is counted, liked or ranked." />

        <Telemetry />

        <div className="mt-20 flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`relative isolate shrink-0 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${tab === t.id ? 'border-fg text-canvas' : 'border-line-2 text-muted hover:text-fg'}`}>
              {t.label}
              {tab === t.id && <motion.span layoutId="stream-tab" transition={lux(0.8)} className="absolute inset-0 -z-10 rounded-full bg-fg" />}
            </button>
          ))}
          {unlocked && <span className="label ml-auto shrink-0 self-center pb-3 !text-accent">Private mode</span>}
        </div>

        <motion.ol layout className="mt-12 grid grid-flow-row-dense gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {entries.map((e) => (
              <motion.li
                layout
                key={e.id}
                id={`plate-${e.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={lux(0.8)}
                className={`scroll-mt-24 ${e.aspect === '16:9' ? 'sm:col-span-2' : ''}`}
              >
                <button type="button" onClick={() => setOpen(e)} data-cursor="View" className="group block w-full text-left">
                  <SettlePlate className="relative rounded-[1.5rem] md:rounded-[1.75rem]">
                    <div style={{ aspectRatio: ASPECT[e.aspect] }} className="transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02]">
                      <Plate entry={e} index={plateNo.get(e.id) ?? 0} />
                    </div>
                  </SettlePlate>
                  <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-line pt-3">
                    <span className="mono text-[10px] text-accent">{String(plateNo.get(e.id)).padStart(3, '0')}</span>
                    <span className="mono text-[10px] text-faint">{date(e.date)}</span>
                  </div>
                  <p className="serif mt-2 text-[26px] transition-colors duration-500 group-hover:text-fg-soft">{e.title}</p>
                  <p className="label mt-1 !text-[10px]">
                    {e.category}
                    {e.private && <span className="ml-3 !text-accent">· Private</span>}
                  </p>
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
      </div>
      <Lightbox entry={open} onClose={() => setOpen(null)} />
    </section>
  )
}
