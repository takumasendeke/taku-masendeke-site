import poster from './poster.json'

/** The Worldview poster's baked geometry (scripts/bake-poster.py), in pixels of the photograph's crop. */
export const POSTER = poster

const [, CH] = POSTER.size
// The art runs from a little above the crown (the outer rings) to the photograph's bottom edge.
const TOP = POSTER.crown - 32
const ART_H = CH - TOP
// The silhouette's middle across, in crop pixels (the crop keeps more paper behind the head).
const MID_X = POSTER.size[0] / 2

/** How far the dye runs out beyond the head, crop px. The still covers the crop widened by this
 *  much at the sides and the top (scripts/capture-poster-still.cjs must use the same number). */
export const DYE = 560

/** Set only by scripts/capture-poster-still.cjs: a fixed frame, so the whole dye fits the capture. */
declare global {
  interface Window {
    __POSTER_FRAME__?: { s: number; x: number; y: number }
  }
}

/**
 * Where the poster sits on a W × H screen (CSS px): screen = (x, y) + crop px × s. Shared by the
 * engine (src/poster/poster.ts) and the still, so both land in the same place.
 *
 * Wide screens: the art fills the height, its top just under the header, its bottom on the
 * screen's bottom edge (the shirt runs on below the photograph), a little right of centre so the
 * notes have the left. Tall screens: held to the width, standing on the bottom edge, the copy above.
 */
export function frame(W: number, H: number) {
  if (typeof window !== 'undefined' && window.__POSTER_FRAME__) return window.__POSTER_FRAME__
  const wide = W > H
  const s = wide ? Math.min((0.92 * H) / ART_H, (0.56 * W) / POSTER.size[0]) : Math.min((1.12 * W) / POSTER.size[0], (0.6 * H) / ART_H)
  const x = (wide ? 0.6 : 0.5) * W - MID_X * s
  const y = H - CH * s
  return { s, x, y }
}
