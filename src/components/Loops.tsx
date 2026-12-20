import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useRef, type RefObject } from 'react'

/**
 * One thick, flat-coloured tube that draws itself in as its section scrolls into view.
 * It starts blank, enters from the edge, loops around the section title (passing behind
 * the letters, then back across them in front), swings through the open space in one big
 * gentle loop and runs off behind the photograph. Each section gets a slightly different
 * shade of the accent, light near the top of the page and deeper further down (`tone`).
 *
 * The route is built from the title's measured position, so it fits every title length.
 * The curve is a centripetal Catmull-Rom spline, which never forms cusps or kinks. The
 * whole tube is drawn behind the content; the stretches listed in `front` are drawn a
 * second time above it, in the same colour, so the hand-over is invisible. No filters
 * or shadows: they repaint on every scroll frame. The parent must be `relative isolate`
 * and its content `relative z-10`.
 */

type Pt = [number, number]
type Route = { pts: Pt[]; front: [number, number][] }
export type LoopVariant = 'head' | 'skills'

// Two ends of the accent ramp (the accent's hue, light → deep).
const LIGHT = [176, 184, 255]
const DEEP = [58, 74, 255]
const shade = (tone: number) => {
  const k = Math.min(1, Math.max(0, tone))
  const c = LIGHT.map((v, i) => Math.round(v + (DEEP[i] - v) * k))
  return `rgb(${c[0]} ${c[1]} ${c[2]})`
}

type Rect = { x0: number; y0: number; x1: number; y1: number }

/** Points around a circle, clockwise on screen, from angle a0 through `sweep` radians. */
function arc(cx: number, cy: number, r: number, a0: number, sweep: number): Pt[] {
  const n = Math.max(2, Math.round(sweep / (Math.PI / 4)))
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + (sweep * i) / n
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt
  })
}

/**
 * Enter top-left, make one big round loop in the open space, dive down behind the title,
 * curl round its left end and come back across the letters in front, then rise and run
 * off behind the image (or into open space).
 */
function headRoute(w: number, h: number, t: Rect, seed: number, exitX: number): Route {
  const th = t.y1 - t.y0
  const cy = (t.y0 + t.y1) / 2
  const tw = t.x1 - t.x0
  const gap = Math.max(0.16 * w, exitX - t.x1) // open space between the title and the image
  const mx = t.x1 + gap * 0.5
  const r = Math.max(60, Math.min(0.24 * h, 0.3 * gap))
  const ly = Math.max(r + 0.05 * h, Math.min(t.y0 - r - 0.5 * th, 0.4 * h)) * (seed % 2 ? 0.94 : 1)
  const pts: Pt[] = [
    [-0.08 * w, 0.34 * h],
    [0.45 * mx, 0.1 * h],
    [mx - 1.3 * r, ly - r],
    ...arc(mx, ly, r, -Math.PI / 2, 2 * Math.PI + Math.PI / 2), // one full loop, leaving down its right side
    [mx + 0.1 * r, ly + 1.75 * r],
    [t.x1 + 0.03 * w, cy - 0.08 * th], // behind the letters (upper half), heading left
    [t.x0 + 0.5 * tw, cy - 0.06 * th],
    [t.x0 - 0.025 * w, cy + 0.02 * th], // round the left end: start of the front stretch
    [t.x0 + 0.06 * tw, t.y1 + 0.2 * th],
    [t.x0 + 0.5 * tw, cy + 0.36 * th], // back along the baseline, in front
    [t.x1 + 0.07 * w, cy + 0.2 * th], // past the title: end of the front stretch
    [exitX - 0.06 * w, 0.58 * h],
    [exitX + 0.12 * w, 0.5 * h],
    [1.1 * w, 0.4 * h],
  ]
  const f0 = 3 + 11 + 3 // points before the arc + arc points (11) + the three after it
  return { pts, front: [[f0, f0 + 3]] }
}

/** Phones: one loop beside the title, then round the title's left end and back along its baseline in front. */
function phoneRoute(w: number, t: Rect): Route {
  const th = t.y1 - t.y0
  const cy = (t.y0 + t.y1) / 2
  const r = 0.15 * w
  const cx = 0.76 * w
  const ly = Math.max(r + 46, cy - 0.15 * th) // keep clear of the label above the header box
  const pts: Pt[] = [
    [-0.1 * w, ly - 1.2 * r],
    [cx - 1.4 * r, ly - r],
    ...arc(cx, ly, r, -Math.PI / 2, 2 * Math.PI + Math.PI / 2),
    [cx - 0.2 * r, ly + 1.5 * r],
    [0.45 * w, cy - 0.05 * th],
    [-0.03 * w, cy + 0.05 * th],
    [0.06 * w, t.y1 + 0.2 * th],
    [0.45 * w, cy + 0.36 * th],
    [0.85 * w, t.y1 + 0.1 * th],
    [1.1 * w, t.y1 - 0.4 * th],
  ]
  const f0 = 2 + 11 + 2
  return { pts, front: [[f0, f0 + 3]] }
}

/** Centripetal Catmull-Rom through the points, as cubic Béziers (no cusps, no sharp kinks). */
function spline(p: Pt[]): string {
  const d = (a: Pt, b: Pt) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5)
  let s = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`
  for (let i = 0; i < p.length - 1; i++) {
    const first = i === 0, lastSeg = i + 2 >= p.length
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)]
    const d1 = first ? d(p1, p2) : d(p0, p1), d2 = d(p1, p2), d3 = lastSeg ? d(p1, p2) : d(p2, p3)
    const c1: Pt = [0, 0], c2: Pt = [0, 0]
    for (let k = 0; k < 2; k++) {
      // Tangents from the centripetal parameterisation.
      const m1 = ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2) * d2
      const m2 = ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3) * d2
      c1[k] = p1[k] + (first ? (p2[k] - p1[k]) / 3 : m1 / 3)
      c2[k] = p2[k] - (lastSeg ? (p2[k] - p1[k]) / 3 : m2 / 3)
    }
    s += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return s
}

export function Loops({ seed = 0, variant = 'head', tone = 0.5, target }: { seed?: number; variant?: LoopVariant; tone?: number; target: RefObject<HTMLElement | null> }) {
  const box = useRef<HTMLDivElement>(null)
  const last = useRef(-1) // last painted progress
  const fronts = useRef<[number, number][]>([]) // arc-length fractions drawn above the content
  const reduce = useReducedMotion()
  // Starts blank as the section enters; fully drawn once its bottom is a little past mid-screen.
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.9', 'end 0.55'] })

  const paint = (p: number) => {
    const el = box.current
    if (!el) return
    const t = reduce ? 1 : Math.min(1, Math.max(0, p))
    if (t === last.current) return
    last.current = t
    const back = el.querySelector<SVGPathElement>('[data-layer="back"] path')
    if (back) {
      back.style.visibility = t >= 0.002 ? 'visible' : 'hidden'
      back.style.strokeDasharray = '1 2'
      back.style.strokeDashoffset = String(1 - t)
    }
    el.querySelectorAll<SVGPathElement>('[data-layer="front"] path').forEach((path, i) => {
      const [s0, s1] = fronts.current[i] ?? [1, 1]
      const L = Math.min(s1 - s0, Math.max(0, t - s0))
      path.style.visibility = L >= 0.002 ? 'visible' : 'hidden'
      // A dash of length L starting at s0 (a negative offset moves the pattern forward).
      path.style.strokeDasharray = `${L} 3`
      path.style.strokeDashoffset = String(-s0)
    })
  }

  useEffect(() => {
    const el = box.current
    const host = target.current
    if (!el || !host) return
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight
      const b = el.getBoundingClientRect()
      const heading = host.querySelector<HTMLElement>('h1, h2, h3')
      let r: Rect = { x0: 0, y0: h * 0.55, x1: w * 0.35, y1: h * 0.75 }
      if (heading) {
        const hb = heading.getBoundingClientRect()
        // The letters' own extent: union of the text nodes' boxes (wrapper spans can be wider).
        const range = document.createRange()
        const walk = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
        const tb = { left: Infinity, right: -Infinity }
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          if (!n.textContent?.trim()) continue
          range.selectNodeContents(n)
          for (const q of range.getClientRects()) {
            tb.left = Math.min(tb.left, q.left)
            tb.right = Math.max(tb.right, q.right)
          }
        }
        if (!isFinite(tb.left)) Object.assign(tb, { left: hb.left, right: hb.left + hb.width * 0.4 })
        r = { x0: tb.left - b.left, x1: tb.right - b.left, y0: hb.top - b.top, y1: hb.bottom - b.top }
      }
      const exitX = variant === 'skills' ? w * 0.82 : w - 22 * 16 // the image column on wide screens
      const route = w < 700 ? phoneRoute(w, r) : headRoute(w, h, r, seed, exitX)
      const d = spline(route.pts)
      const sw = Math.max(14, Math.min(34, w * 0.022))
      el.querySelectorAll('svg').forEach((svg) => svg.setAttribute('viewBox', `0 0 ${w} ${h}`))
      const paths = [...el.querySelectorAll<SVGPathElement>('path')]
      // Arc-length fraction at a through-point, measured with one path as a ruler.
      const ruler = paths[0]
      ruler.setAttribute('d', d)
      const total = ruler.getTotalLength() || 1
      const at = (i: number) => {
        ruler.setAttribute('d', spline(route.pts.slice(0, i + 1)))
        return ruler.getTotalLength() / total
      }
      fronts.current = route.front.map(([a, z]) => [at(a), at(z)])
      paths.forEach((path) => {
        path.setAttribute('d', d)
        path.setAttribute('stroke-width', String(sw))
      })
      last.current = -1
      paint(scrollYProgress.get())
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, variant, reduce])

  useMotionValueEvent(scrollYProgress, 'change', paint)

  const svg = 'pointer-events-none absolute inset-0 h-full w-full overflow-visible'
  const path = <path pathLength={1} fill="none" stroke={shade(tone)} strokeLinecap="round" strokeLinejoin="round" style={{ visibility: 'hidden' }} />
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-10 md:-inset-y-16">
      <svg data-layer="back" className={`${svg} z-0`}>
        {path}
      </svg>
      <svg data-layer="front" className={`${svg} z-30`}>
        {path}
      </svg>
    </div>
  )
}
