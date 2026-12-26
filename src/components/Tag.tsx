import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { lux } from '../lib/motion'
import { usePeek } from '../lib/usePeek'

/** A formal tag that explains itself: hover or tap it for one plain line. */
export function Tag({ name, meaning }: { name: string; meaning: string }) {
  const { open, hold, onClick } = usePeek<HTMLLIElement>()
  const note = useRef<HTMLSpanElement>(null)

  // The note hangs under its tag, but never off the screen: it moves in from the right edge, and
  // stands above the tag when there is no room below. Measured against the page's own box, not
  // innerHeight, and hung from the tag's right side (`right-0`) until then: a note that sticks out
  // to the right, even for an instant, makes a phone zoom out and report a taller window.
  useLayoutEffect(() => {
    const el = note.current, tag = hold.ref.current?.getBoundingClientRect()
    if (!open || !el || !tag) return
    const { clientWidth, clientHeight } = document.documentElement
    const above = tag.bottom + el.offsetHeight + 16 > clientHeight
    el.style.left = `${Math.min(0, clientWidth - 20 - el.offsetWidth - tag.left)}px`
    el.style.right = 'auto'
    el.style[above ? 'bottom' : 'top'] = 'calc(100% + 8px)'
  }, [open, hold.ref])

  return (
    <li {...hold} className="relative">
      <button
        type="button"
        onClick={onClick}
        className={`rounded-full border px-3 py-1.5 text-[12px] leading-[1.4] transition-colors duration-500 md:py-1 md:text-[12px] ${open ? 'border-fg bg-fg text-canvas' : 'border-line-2 text-muted hover:border-fg hover:text-fg'}`}
      >
        {name}
        <span className="sr-only">, what it means</span>
      </button>
      {/* A status, so a screen reader hears the line when the tag is pressed. */}
      <span role="status">
        <AnimatePresence>
          {open && (
            <motion.span
              ref={note}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={lux(0.4)}
              className="absolute right-0 z-30 block w-max max-w-[min(19rem,calc(100vw-2.5rem))] rounded-2xl bg-fg px-4 py-3 text-[14px] leading-snug text-canvas md:text-[13px]"
            >
              {meaning}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </li>
  )
}
