import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { wiki } from '../data'
import { spring } from '../lib/motion'
import { Glass } from './Glass'
import { Txt } from './Txt'

const byId = new Map(wiki.glossary.map((g) => [g.id, g]))

/** Inline wiki term with a Liquid Glass preview card on hover (desktop) or tap (touch). */
export function WikiLink({ id, label }: { id: string; label?: string }) {
  const term = byId.get(id)
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [open])

  if (!term) return <Txt>{label ?? id}</Txt>

  const show = () => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(true), 120)
  }
  const hide = () => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), 160)
  }

  return (
    <span ref={ref} className="relative inline" onPointerEnter={(e) => e.pointerType === 'mouse' && show()} onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline text-signal decoration-signal/40 underline-offset-[3px] hover:underline"
      >
        <Txt>{label ?? term.title}</Txt>
      </button>
      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={spring}
            className="absolute left-0 top-full z-40 mt-2 block w-[min(20rem,80vw)] origin-top-left text-left"
          >
            <Glass displacement={0} className="block rounded-2xl bg-[rgba(26,26,31,0.9)] p-4">
              <span className="eyebrow block">{term.kind}</span>
              <span className="mt-1 block text-[15px] font-semibold text-ink">
                <Txt>{term.title}</Txt>
              </span>
              <span className="mt-1.5 block text-[13px] leading-relaxed text-ink-2">
                <Txt>{term.summary}</Txt>
              </span>
              {term.link && (
                <a href={term.link} target="_blank" rel="noreferrer" className="mt-2 block text-[13px] text-signal">
                  Read more ↗
                </a>
              )}
            </Glass>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}
