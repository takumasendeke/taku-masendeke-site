import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLenis } from '../lib/lenis'
import { lux } from '../lib/motion'

/** Full-screen layer. Pauses Lenis while open. */
export function Overlay({ open, onClose, label, children, className = '' }: { open: boolean; onClose: () => void; label: string; children: ReactNode; className?: string }) {
  const lenis = useLenis()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    lenis?.stop()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    const restore = document.activeElement as HTMLElement | null
    setTimeout(() => panel.current?.querySelector<HTMLElement>('[data-autofocus],input,button')?.focus(), 60)
    return () => {
      lenis?.start()
      document.body.style.overflow = prev
      removeEventListener('keydown', onKey)
      requestAnimationFrame(() => restore?.focus?.({ preventScroll: true }))
    }
  }, [open, onClose, lenis])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] print:hidden" role="dialog" aria-modal="true" aria-label={label}>
          <motion.div
            ref={panel}
            data-lenis-prevent
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(100% 0 0 0)' }}
            transition={lux(1)}
            className={`absolute inset-0 overflow-y-auto bg-canvas ${className}`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
