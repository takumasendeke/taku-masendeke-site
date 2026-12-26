import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { lux } from '../lib/motion'

/**
 * Micro-anchors for the open page: small `+` crosshairs where hairlines meet a content edge, and
 * `01 / Label` index tags. They make open space read as composition rather than as something
 * missing. Hairline colour only; no fills.
 */

/** A small `+`, centred on the point given by `className` (e.g. `left-0 top-0`) or by `left` (a CSS length). */
export function Cross({ className = '', left }: { className?: string; left?: string }) {
  return (
    <span aria-hidden style={left ? { left } : undefined} className={`pointer-events-none absolute z-10 print:hidden h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 ${className}`}>
      <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-fg/40" />
      <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-fg/40" />
    </span>
  )
}

/** `+` at each corner of the nearest positioned box. */
export function Corners() {
  return (
    <>
      <Cross className="left-0 top-0" />
      <Cross className="left-full top-0" />
      <Cross className="left-0 top-full" />
      <Cross className="left-full top-full" />
    </>
  )
}

/** A hairline that draws in from the left, with a `+` at each end. */
export function PlusRule({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`relative h-px ${className}`}>
      <motion.div className="h-px w-full origin-left bg-line" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true, margin: '-8% 0px' }} transition={lux(1.6)} />
      <Cross className="left-0 top-1/2" />
      <Cross className="left-full top-1/2" />
    </div>
  )
}

/**
 * A full-bleed hairline (edge to edge of the screen) with a `+` where it crosses the content
 * edges, and at the column lines of a `cols`-column grid on wide screens.
 */
export function BleedRule({ cols = 0, className = '' }: { cols?: number; className?: string }) {
  return (
    <div aria-hidden className={`relative h-px w-full bg-line ${className}`}>
      <div className="mx-auto h-px max-w-[1600px] px-5 md:px-10">
        <div className="relative h-px">
          <Cross className="left-0 top-1/2" />
          <Cross className="left-full top-1/2" />
          {Array.from({ length: Math.max(0, cols - 1) }, (_, i) => (
            <Cross key={i} className="top-1/2 hidden lg:block" left={`${(((i + 1) / cols) * 100).toFixed(4)}%`} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** `01 / Label`: the section index in the numeral face, a slash, and the label. */
export function IndexTag({ n, children, className = '' }: { n: string; children: ReactNode; className?: string }) {
  return (
    <p className={`label flex items-baseline gap-2.5 ${className}`}>
      <span className="mono text-accent">{n}</span>
      <span aria-hidden className="text-faint">/</span>
      <span>{children}</span>
    </p>
  )
}
