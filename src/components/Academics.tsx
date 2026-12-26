import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { academics, type AcademicRecord } from '../data'
import { lux } from '../lib/motion'

function Record({ r, open, onToggle }: { r: AcademicRecord; open: boolean; onToggle: () => void }) {
  const cols = `grid-cols-[minmax(0,1fr)_auto] ${r.columns.grade && r.columns.mark ? 'sm:grid-cols-[5.5rem_minmax(0,1fr)_6rem_6rem]' : 'sm:grid-cols-[5.5rem_minmax(0,1fr)_7rem]'}`
  return (
    <li className="border-b border-line">
      <button type="button" onClick={onToggle} aria-expanded={open} className="group grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-4 py-6 text-left md:grid-cols-[5rem_minmax(0,1fr)_auto_2rem] print:grid-cols-[5rem_minmax(0,1fr)_auto] print:py-3">
        <span className="mono text-[13px] text-accent">{r.year}</span>
        <span className="min-w-0">
          <span className="serif block text-[clamp(1.35rem,2.2vw,1.9rem)] leading-tight transition-colors duration-500 group-hover:text-fg-soft">{r.title}</span>
          <span className="mt-1 block text-[12px] text-faint sm:truncate">{r.issuer}</span>
        </span>
        <span className="mono hidden text-[13px] text-fg md:block print:block">{r.headline}</span>
        <span className="relative h-3 w-3 self-center print:hidden" aria-hidden>
          <span className="absolute left-0 top-1/2 h-px w-3 bg-fg" />
          <motion.span className="absolute left-1/2 top-0 h-3 w-px bg-fg" animate={{ scaleY: open ? 0 : 1 }} transition={lux(0.6)} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={lux(0.8)} className="overflow-hidden">
            <div className="pb-10 md:pl-[5rem]">
              <p className="mono mb-5 text-[13px] text-fg md:hidden print:hidden">{r.headline}</p>
              {r.honours && (
                <ul className="mb-6 flex flex-wrap gap-2">
                  {r.honours.map((h) => (
                    <li key={h} className="rounded-full border border-accent/30 bg-accent/[0.06] px-3.5 py-1.5 text-[12px] text-accent">
                      {h}
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line-2">
                <div className={`grid ${cols} gap-4 border-b border-line-2 py-3`}>
                  <span className="label hidden sm:block">{r.rows.some((x) => x.code) ? 'Code' : ''}</span>
                  <span className="label">{r.columns.subject}</span>
                  {r.columns.grade && <span className="label text-right sm:text-left">{r.columns.grade}</span>}
                  {r.columns.mark && <span className={`label text-right ${r.columns.grade ? 'hidden sm:block' : ''}`}>{r.columns.mark}</span>}
                </div>
                <ul>
                  {r.rows.map((x) => (
                    <li key={x.subject} className={`grid ${cols} items-baseline gap-4 border-b border-line py-3 text-[14px] last:border-b-0`}>
                      <span className="mono hidden text-[12px] text-faint sm:block">{x.code}</span>
                      <span className="min-w-0 text-fg">{x.subject}</span>
                      {r.columns.grade && (
                        <span className="mono text-right text-fg sm:text-left">
                          {x.grade}
                          {r.columns.mark && x.mark && <span className="ml-2 text-muted sm:hidden">{x.mark}</span>}
                        </span>
                      )}
                      {r.columns.mark && <span className={`mono text-right text-muted ${r.columns.grade ? 'hidden sm:block' : ''}`}>{x.mark}</span>}
                    </li>
                  ))}
                </ul>
              </div>
              {r.note && <p className="mt-4 text-[13px] text-faint">{r.note}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

/** "Academic record": every results document as a dropdown, newest last. */
export function Academics() {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section id="academics" className="mt-rhythm-2 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <h3 className="serif text-[clamp(2rem,3.6vw,3.25rem)] leading-none">Academic record</h3>
        <p className="max-w-[44ch] text-[14px] text-muted">{academics.intro}</p>
      </div>
      <ol>
        {academics.records.map((r) => (
          <Record key={r.id} r={r} open={open === r.id} onToggle={() => setOpen((o) => (o === r.id ? null : r.id))} />
        ))}
      </ol>
    </section>
  )
}
