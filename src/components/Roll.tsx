import type { ReactNode } from 'react'

/** Text that rolls up to a fresh copy of itself when its `group` parent is hovered. */
export function Roll({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-flex overflow-hidden">
      <span className="block transition-transform duration-500 ease-lux group-hover:-translate-y-full">{children}</span>
      <span aria-hidden className="absolute inset-0 translate-y-full transition-transform duration-500 ease-lux group-hover:translate-y-0">
        {children}
      </span>
    </span>
  )
}

/** Rounded pill button / link, solid or outlined, with rolling text. */
export const pill = (solid = false) =>
  `group inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-[12px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${
    solid ? 'bg-fg text-canvas hover:bg-accent' : 'border border-line-2 bg-canvas text-fg hover:border-fg'
  }`
