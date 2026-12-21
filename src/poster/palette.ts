/**
 * Worldview's bright colours as Tailwind classes: the `vivid-*` constants in src/index.css, which
 * never flip. Literal class names, so Tailwind finds them here.
 */

/** Each loop as a band of colours, outer → inner (`Loops`): the spectrum in the prism's order
 *  (red, amber, mint, blue), started at a different colour for each part of the page. */
export const BANDS = [
  ['stroke-vivid-red', 'stroke-vivid-amber', 'stroke-vivid-mint', 'stroke-vivid-blue'],
  ['stroke-vivid-amber', 'stroke-vivid-mint', 'stroke-vivid-blue', 'stroke-vivid-red'],
  ['stroke-vivid-mint', 'stroke-vivid-blue', 'stroke-vivid-red', 'stroke-vivid-amber'],
  ['stroke-vivid-blue', 'stroke-vivid-red', 'stroke-vivid-amber', 'stroke-vivid-mint'],
] as const
export const bands = (i: number) => BANDS[i % BANDS.length]

/** Fills that carry ink text, in turn. Each is at least 5.7:1 against ink; blue and violet are
 *  too dark for small ink text, so they only appear as pure colour (loops, bands). */
export const FILLS = ['bg-vivid-red', 'bg-vivid-amber', 'bg-vivid-mint', 'bg-vivid-pink'] as const
export const fill = (i: number) => FILLS[i % FILLS.length]

/** The four colours of the spectrum as fills, in the prism's order (dots and marks, no text). */
export const SPECTRUM = ['bg-vivid-red', 'bg-vivid-amber', 'bg-vivid-mint', 'bg-vivid-blue'] as const
