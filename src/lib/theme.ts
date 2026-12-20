/**
 * Worldview is the night side of the site. One number, the theme progress t (0 = light, the
 * Engineer page; 1 = dark, Worldview), moves every colour token at once: during a flip each
 * token is `color-mix(in oklab, light, dark t)` (`:root[data-flip]` in src/index.css), and the
 * Worldview point cloud reads the same t each frame (`themeProgress`), so the page and the
 * WebGL turn together.
 *
 * At rest there is nothing in between: light is the stylesheet as written, dark is
 * `data-theme="dark"` on <html>. A flip adds `data-flip` and an inline `--theme-t` for its
 * 1.4 s and removes both when it lands, so nothing of one side lingers on the other.
 * index.html sets `data-theme` before the first paint for a direct #/worldview link.
 */

const root = document.documentElement
const CHROME = { light: '#ededea', dark: '#0d0e11' } // <meta name="theme-color">: the browser's own bar

/** Full flip, light to dark or back. Its midpoint falls where the route crossfade swaps pages. */
const DURATION = 1400

let t = root.dataset.theme === 'dark' ? 1 : 0
let target = t
let raf = 0
let flips = 0 // counts flips, so a late clean-up never ends a newer one's
const landed = new Set<() => void>()

/** 0 (light) … 1 (dark), this frame. */
export const themeProgress = () => t

/** True while the colours are on their way from one side to the other. */
export const flipping = () => raf !== 0

const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)

function chrome(dark: boolean) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (meta) meta.content = dark ? CHROME.dark : CHROME.light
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

/** Land on one side: plain tokens again, no flip state left behind. */
function land(dark: boolean) {
  t = dark ? 1 : 0
  root.removeAttribute('data-flip')
  root.style.removeProperty('--theme-t')
  root.style.removeProperty('color-scheme')
  if (dark) root.dataset.theme = 'dark'
  else root.removeAttribute('data-theme')
  chrome(dark)
  // Colour transitions come back only once the plain tokens have been styled (two frames), or
  // every pill would replay a fade over a difference nobody can see.
  const n = flips
  requestAnimationFrame(() => requestAnimationFrame(() => n === flips && root.removeAttribute('data-flipping')))
  const fns = [...landed]
  landed.clear()
  fns.forEach((fn) => fn())
}

/**
 * Turn the page dark (Worldview) or light (Engineer). Animated unless `animate` is false
 * (reduced motion, or the first render, which the head script has already set). Reversing
 * mid-flip carries on from wherever the colours are.
 */
export function setTheme(dark: boolean, animate = true) {
  const to = dark ? 1 : 0
  if (to === target && (raf || t === to)) return
  target = to
  cancelAnimationFrame(raf)
  raf = 0
  if (!animate || t === to) return land(dark)

  const from = t
  const dur = DURATION * Math.abs(to - from)
  const t0 = performance.now()
  flips++
  root.style.setProperty('--theme-t', from.toFixed(4))
  root.dataset.flip = ''
  root.dataset.flipping = ''
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur)
    t = from + (to - from) * inOut(k)
    root.style.setProperty('--theme-t', t.toFixed(4))
    // Scrollbars and form controls follow at the midpoint, with the browser bar.
    const half = t > 0.5
    if (root.style.getPropertyValue('color-scheme') !== (half ? 'dark' : 'light')) {
      root.style.setProperty('color-scheme', half ? 'dark' : 'light')
      chrome(half)
    }
    if (k < 1) raf = requestAnimationFrame(step)
    else {
      raf = 0
      land(dark)
    }
  }
  raf = requestAnimationFrame(step)
}
