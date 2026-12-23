import { type MouseEvent, type PointerEvent as Pointer, useEffect, useRef, useState } from 'react'

/**
 * A small note beside its trigger (the footnotes, Worldview's tags): it opens under a mouse, on a
 * tap, or on Enter, and closes on leaving, on a tap anywhere else, or on Escape.
 */
export function usePeek<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const timer = useRef<number>(undefined)
  const [open, setOpen] = useState(false)

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    addEventListener('pointerdown', away)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', away)
      removeEventListener('keydown', esc)
    }
  }, [open])

  const later = (e: Pointer, v: boolean, ms: number) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(v), ms)
  }
  return {
    open,
    /** Spread on the element that holds both the trigger and its note. */
    hold: { ref, onPointerEnter: (e: Pointer) => later(e, true, 140), onPointerLeave: (e: Pointer) => later(e, false, 180) },
    /** The trigger's click. A mouse has opened the note by hovering, so its click keeps it open. */
    onClick: (e: MouseEvent) => {
      clearTimeout(timer.current)
      const mouse = (e.nativeEvent as PointerEvent).pointerType === 'mouse'
      setOpen((o) => mouse || !o)
    },
  }
}
