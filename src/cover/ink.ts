/**
 * The page's own text as a picture, for the glass: every glyph drawn where the browser set it, so
 * the cover's name can be on the glass and break with it, and shards can refract the title behind
 * them. White on black; the red channel is the coverage.
 */

export type RGB = readonly [number, number, number]
const light = ([r, g, b]: RGB) => 0.299 * r + 0.587 * g + 0.114 * b

/** Any CSS colour, however it is written, as the display values 0..255 it comes out as: painted on a pixel and read back. */
export function shownAs(color: string, ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })): RGB {
  if (!ctx) return [0, 0, 0]
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  const under = ctx.getImageData(0, 0, 1, 1)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  ctx.putImageData(under, 0, 0)
  ctx.restore()
  return [r, g, b]
}

/**
 * Draw the text inside `root` into `canvas` at `scale` pixels per CSS pixel. `root` fills the frame;
 * its own transform is ignored, and text its ancestors clip (a masked line, an off-screen label) is
 * clipped the same way. All of it is solid; or, given the page's ground and its darkest ink, text of
 * a lighter colour is drawn as much fainter.
 */
export function inkOf(root: HTMLElement, canvas: HTMLCanvasElement, scale: number, page?: { ground: RGB; ink: RGB }) {
  const W = root.offsetWidth, H = root.offsetHeight
  canvas.width = Math.max(1, Math.round(W * scale))
  canvas.height = Math.max(1, Math.round(H * scale))
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false })
  if (!ctx) return false
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const box = root.getBoundingClientRect()
  if (!box.width) return false
  const k = W / box.width // undoes the root's own scale
  const at = (r: DOMRect) => ({ x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k })
  const seen = new Map<string, number>()
  const weigh = (color: string) => {
    let k = page ? seen.get(color) : 1
    if (k === undefined && page) {
      k = (light(page.ground) - light(shownAs(color, ctx))) / (light(page.ground) - light(page.ink) || 1)
      seen.set(color, (k = Math.min(1, Math.max(0, k))))
    }
    return k ?? 1
  }
  const range = document.createRange()
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
    const host = node.parentElement
    if (!host || !node.data.trim()) continue
    const style = getComputedStyle(host)
    const strength = weigh(style.color)
    ctx.save()
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    for (let el: HTMLElement | null = host; el && el !== root; el = el.parentElement) {
      if (getComputedStyle(el).overflowX === 'visible') continue
      const c = at(el.getBoundingClientRect())
      ctx.beginPath()
      ctx.rect(c.x, c.y, c.w, c.h)
      ctx.clip()
    }
    ctx.globalAlpha = strength
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'alphabetic'
    const rise = Math.round(ctx.measureText('x').fontBoundingBoxAscent)
    const upper = style.textTransform === 'uppercase'
    let i = 0
    for (const glyph of node.data) {
      range.setStart(node, i)
      i += glyph.length
      range.setEnd(node, i)
      if (!glyph.trim()) continue
      const r = range.getClientRects()[0]
      if (!r || !r.width) continue
      const p = at(r)
      ctx.fillText(upper ? glyph.toUpperCase() : glyph, p.x, Math.round(p.y + rise)) // browsers set type on whole px
    }
    ctx.restore()
  }
  return true
}
