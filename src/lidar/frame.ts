/**
 * Where the Engineer landing's portrait sits on the screen. Shared by the point cloud (lidar.ts) and the
 * still that stands in for it when the cloud cannot run (LidarHero.tsx), so both frame the
 * face the same way.
 *
 * face.json holds the anchors that scripts/bake-face.py measured on the photograph (normalised
 * to its size): the head's box (crown to chin, glasses to ear), the eyes and the nose tip, and
 * the range of the baked height in photograph pixels.
 */
import face from './face.json'

export const FACE = face

/**
 * The portrait's placement for a W × H screen: a photograph pixel (u, v) lands at
 * (x + u · s, y + v · s) CSS px. The head (crown to chin) takes 80% of a wide screen's height
 * with the crown at 8%; a tall screen holds it to the width (the hair just reaching both edges)
 * and sets it a little lower. Centred across.
 */
export function frame(W: number, H: number) {
  const [pw, ph] = face.size
  const [x0, y0, x1, y1] = face.head
  const wide = W > H
  const s = Math.min(((wide ? 0.8 : 0.58) * H) / ((y1 - y0) * ph), ((wide ? 0.72 : 1) * W) / ((x1 - x0) * pw))
  const x = W / 2 - ((x0 + x1) / 2) * pw * s
  const y = (wide ? 0.08 : 0.17) * H - y0 * ph * s
  return { s, x, y, eye: y + face.eyes[1] * ph * s }
}
