/**
 * The site has three sides, one per route: dark (Engineer, under the point cloud), light (Life,
 * under the frosted cover) and paper (Worldview, under the poster).
 * Three weights, one per side and always summing to 1, move every colour token at once: during a
 * flip each token is a mix of its three values by those weights (`:root[data-flip]` in
 * src/index.css, two nested `color-mix(in oklab, …)`s), and the landings' WebGL reads the same
 * weights each frame (`themeProgress` is the dark side's: the Engineer point cloud's alpha
 * follows it), so the page and the canvases turn together.
 *
 * At rest there is nothing in between: light is the stylesheet as written, dark is
 * `data-theme="dark"` on <html> and paper is `data-theme="paper"`. A flip adds `data-flip` and
 * inline weights for its 1.4 s and removes them when it lands, so nothing of one side lingers on
 * another. A flip that changes course midway (a third route chosen while the colours are still
 * moving) carries on from wherever they are. index.html sets `data-theme` before the first paint
 * for a direct link (the home page, #/engineer: dark; /worldview/: paper).
 */

export type Side = 'light' | 'paper' | 'dark'

const root = document.documentElement
// <meta name="theme-color">: the browser's own bar.
const CHROME: Record<Side, string> = { light: '#ededea', paper: '#f4f0e7', dark: '#0d0e11' }
const SIDES: Side[] = ['light', 'paper', 'dark']

/** Full flip from one side to another. Its midpoint falls where the route crossfade swaps pages. */
const DURATION = 1400

const sideOf = (v?: string): Side => (v === 'dark' || v === 'paper' ? v : 'light')
const onehot = (s: Side): number[] => SIDES.map((x) => (x === s ? 1 : 0))

let w = onehot(sideOf(root.dataset.theme)) // light, paper, dark
let target: Side = sideOf(root.dataset.theme)
let raf = 0
let flips = 0 // counts flips, so a late clean-up never ends a newer one's
const landed = new Set<() => void>()

/** How dark the page is this frame: 0 … 1 (Engineer). */
export const themeProgress = () => w[2]

/** How much of the paper side the page is this frame: 0 … 1 (Worldview). */
export const paperProgress = () => w[1]

/** True while the colours are on their way from one side to another. */
export const flipping = () => raf !== 0

const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

function chrome(side: Side) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = CHROME[side]
}

/** Call `fn` once no flip is running (now, if none is). Returns a cancel function. */
export function afterFlip(fn: () => void) {
  if (!raf) {
    fn()
    return () => {}
  }
  landed.add(fn)
  return () => void landed.delete(fn)
}

/** The weights as the stylesheet reads them (see `:root[data-flip]`). */
function paint() {
  const [l, f, d] = w
  root.style.setProperty('--mix-f', `${(f * 100).toFixed(3)}%`)
  root.style.setProperty('--mix-d', `${(l + d > 1e-6 ? (d / (l + d)) * 100 : 0).toFixed(3)}%`)
  root.style.setProperty('--theme-t', d.toFixed(4)) // photographs dim a touch on the dark side
}

/** Land on one side: plain tokens again, no flip state left behind. */
function land(side: Side) {
  w = onehot(side)
  root.removeAttribute('data-flip')
  for (const p of ['--mix-f', '--mix-d', '--theme-t', 'color-scheme']) root.style.removeProperty(p)
  if (side === 'light') root.removeAttribute('data-theme')
  else root.dataset.theme = side
  chrome(side)
  // Colour transitions come back only once the plain tokens have been styled (two frames), or
  // every pill would replay a fade over a difference nobody can see.
  const n = flips
  requestAnimationFrame(() => requestAnimationFrame(() => n === flips && root.removeAttribute('data-flipping')))
  const fns = [...landed]
  landed.clear()
  fns.forEach((fn) => fn())
}

/**
 * Turn the page to one side. Animated unless `animate` is false (reduced motion, or the first
 * render, which the head script has already set). Changing course mid-flip carries on from
 * wherever the colours are.
 */
export function setTheme(side: Side, animate = true) {
  const to = onehot(side)
  const there = w.every((v, i) => v === to[i])
  if (side === target && (raf || there)) return
  target = side
  cancelAnimationFrame(raf)
  raf = 0
  if (!animate || there) return land(side)

  const from = [...w]
  const dur = DURATION * (1 - from[SIDES.indexOf(side)]) // the share of the way still to go
  const t0 = performance.now()
  flips++
  paint()
  root.dataset.flip = ''
  root.dataset.flipping = ''
  let shown: Side | null = null
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur)
    const e = inOut(k)
    w = from.map((v, i) => v + (to[i] - v) * e)
    paint()
    // Scrollbars, form controls and the browser bar follow whichever side leads.
    const lead = SIDES[w.indexOf(Math.max(...w))]
    if (lead !== shown) {
      shown = lead
      root.style.setProperty('color-scheme', lead === 'dark' ? 'dark' : 'light')
      chrome(lead)
    }
    if (k < 1) raf = requestAnimationFrame(step)
    else {
      raf = 0
      land(side)
    }
  }
  raf = requestAnimationFrame(step)
}
