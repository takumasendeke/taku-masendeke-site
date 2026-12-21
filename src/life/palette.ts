/**
 * Life's colours as Tailwind classes: the `life-*` constants in src/index.css, which never flip.
 * Literal class names, so Tailwind finds them here.
 */

/** The loop of each part as a band of colours, outer → inner (`Loops`): the spectrum in the
 *  prism's order (red, amber, mint, blue), started at the part's own colour. */
export const BANDS = {
  sport: ['stroke-life-red', 'stroke-life-amber', 'stroke-life-mint', 'stroke-life-blue'],
  story: ['stroke-life-amber', 'stroke-life-mint', 'stroke-life-blue', 'stroke-life-red'],
  stream: ['stroke-life-blue', 'stroke-life-red', 'stroke-life-amber', 'stroke-life-mint'],
} as const

/** Fills that carry ink text, in turn. Each is at least 5.7:1 against ink; blue and violet are
 *  too dark for small ink text, so they only appear as pure colour (loops, bands). */
export const FILLS = ['bg-life-red', 'bg-life-amber', 'bg-life-mint', 'bg-life-pink'] as const
export const fill = (i: number) => FILLS[i % FILLS.length]

/** The four colours of the spectrum as fills, in the prism's order (dots and marks, no text). */
export const SPECTRUM = ['bg-life-red', 'bg-life-amber', 'bg-life-mint', 'bg-life-blue'] as const
