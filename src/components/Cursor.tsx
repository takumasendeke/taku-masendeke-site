import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { useEffect, useState } from 'react'

/**
 * Follower that grows into a labelled disc over anything marked `data-cursor="Label"`.
 * Fine pointers only; the native cursor is left alone everywhere else.
 */
export function Cursor() {
  const x = useMotionValue(-100)
  const y = useMotionValue(-100)
  const sx = useSpring(x, { stiffness: 380, damping: 34, mass: 0.5 })
  const sy = useSpring(y, { stiffness: 380, damping: 34, mass: 0.5 })
  const [label, setLabel] = useState<string | null>(null)
  const [enabled] = useState(() => matchMedia('(hover: hover) and (pointer: fine)').matches)

  useEffect(() => {
    if (!enabled) return
    const move = (e: PointerEvent) => {
      x.set(e.clientX)
      y.set(e.clientY)
      const el = (e.target as Element | null)?.closest?.('[data-cursor]')
      setLabel(el ? el.getAttribute('data-cursor') : null)
    }
    const leave = () => setLabel(null)
    addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    return () => {
      removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [enabled, x, y])

  if (!enabled) return null
  return (
    <motion.div aria-hidden className="pointer-events-none fixed left-0 top-0 z-[95] print:hidden" style={{ x: sx, y: sy }}>
      <AnimatePresence>
        {label && (
          <motion.div
            key="disc"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="-ml-11 -mt-11 flex h-22 w-22 items-center justify-center rounded-full bg-paper text-[12px] font-medium tracking-[0.14em] text-ink uppercase shadow-[0_12px_40px_-8px_rgba(11,12,15,0.35)]"
          >
            {label}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
