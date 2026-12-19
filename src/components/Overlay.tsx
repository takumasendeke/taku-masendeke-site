import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useLenis } from '../lib/lenis'
import { lux } from '../lib/motion'

type Variant = 'full' | 'right' | 'center'

/** Full-screen layer, right slide-over dossier, or centred modal. Pauses Lenis while open. */
export function Overlay({ open, onClose, label, variant = 'full', children, className = '' }: { open: boolean; onClose: () => void; label: string; variant?: Variant; children: ReactNode; className?: string }) {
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

  const anim = {
    full: { initial: { clipPath: 'inset(0 0 100% 0)' }, animate: { clipPath: 'inset(0 0 0% 0)' }, exit: { clipPath: 'inset(100% 0 0 0)' } },
    right: { initial: { x: '105%' }, animate: { x: 0 }, exit: { x: '105%' } },
    center: { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 8 } },
  }[variant]

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={label}>
          {variant !== 'full' && (
            <motion.div className="absolute inset-0 bg-night/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={lux(0.6)} onClick={onClose} />
          )}
          <motion.div
            ref={panel}
            data-lenis-prevent
            {...anim}
            transition={lux(variant === 'full' ? 1 : 0.9)}
            className={
              {
                full: 'absolute inset-0 overflow-y-auto bg-canvas',
                right: 'absolute inset-y-2 right-2 w-[calc(100%-1rem)] max-w-[640px] overflow-y-auto rounded-[1.75rem] bg-canvas',
                center: 'absolute left-1/2 top-[18vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-[1.75rem] bg-canvas',
              }[variant] + ` ${className}`
            }
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
