import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { philosophy, wiki } from '../data'
import { lux, pad } from '../lib/motion'
import { Photo } from './Photo'
import { Txt } from './Txt'

// Number terms in reading order (summary, then chapters, then the worldview), so footnotes run 1, 2, 3…
const order: string[] = []
const scan = (t: string) => {
  for (const m of t.matchAll(/\[\[([a-z0-9-]+)\|/g)) if (!order.includes(m[1])) order.push(m[1])
}
scan(wiki.summary)
wiki.chapters.forEach((c) => c.body.forEach(scan))
scan(JSON.stringify(philosophy))
wiki.glossary.forEach((g) => !order.includes(g.id) && order.push(g.id))
const terms = new Map(wiki.glossary.map((g) => [g.id, { ...g, n: order.indexOf(g.id) + 1 }]))

/** Cross-linked term with a numbered footnote card (hover on desktop, tap on touch). */
export function Footnote({ id, label }: { id: string; label?: string }) {
  const term = terms.get(id)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('pointerdown', close)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', close)
      removeEventListener('keydown', esc)
    }
  }, [open])

  if (!term) return <Txt>{label ?? id}</Txt>
  const delay = (v: boolean, ms: number) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(v), ms)
  }

  return (
    <span
      ref={ref}
      className="relative inline"
      onPointerEnter={(e) => e.pointerType === 'mouse' && delay(true, 140)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && delay(false, 180)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline border-b border-dotted border-accent/60 text-inherit transition-colors hover:border-accent hover:text-fg"
      >
        <Txt>{label ?? term.title}</Txt>
        {/* `data-nosnippet`: keeps the footnote number out of search snippets ("Harare 1"). */}
        <span data-nosnippet>
          <sup className="mono ml-0.5 text-[0.6em] text-accent">{term.n}</sup>
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            role="note"
            initial={{ opacity: 0, y: 8, clipPath: 'inset(0 0 100% 0)' }}
            animate={{ opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0, y: 4 }}
            transition={lux(0.6)}
            className="absolute left-0 top-full z-40 mt-3 block w-[min(22rem,82vw)] overflow-hidden rounded-2xl bg-canvas text-left shadow-[0_30px_60px_-20px_rgba(11,12,15,0.35)] ring-1 ring-line"
          >
            {term.image && <Photo path={term.image} alt="" loading="eager" className={`block aspect-[16/9] w-full ${term.kind === 'School' ? 'bg-white object-contain p-4' : 'object-cover'}`} />}
            <span className="block p-5">
              <span className="flex items-baseline justify-between">
                <span className="label">{term.kind}</span>
                <span className="mono text-[11px] text-accent">Note {pad(term.n)}</span>
              </span>
              <span className="serif mt-3 block text-[26px]">
                <Txt>{term.title}</Txt>
              </span>
              <span className="mt-3 block font-sans text-[13px] leading-relaxed text-muted">
                <Txt>{term.summary}</Txt>
              </span>
              {term.link && (
                <a href={term.link} target="_blank" rel="noreferrer" className="label link-draw mt-4 inline-block !text-accent">
                  Read further
                </a>
              )}
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
