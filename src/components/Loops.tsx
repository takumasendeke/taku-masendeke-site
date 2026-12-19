import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useId, useRef, type RefObject } from 'react'

/**
 * One thick blue tube that draws itself in as the section scrolls into view: it starts
 * blank, enters from the edge, sweeps through the empty space into one big loop and
 * passes behind the image. Routes with `frontFrom` then come back across the image in
 * front of it: from that through-point on (always in open space, so there is no visible
 * cut) the tube is drawn above the content. The tube is shaded as a cylinder (stacked
 * strokes, dark rim to light core) with a soft shadow. The parent must be
 * `relative isolate` and its content `relative z-10`.
 */

type Pt = [number, number]
type Route = { pts: Pt[]; frontFrom?: number }
export type LoopVariant = 'head' | 'skills'

// Through-points in fractions of the container; the curve is a Catmull-Rom spline through them.
// 'head': title bottom-left, image on the right (x ≥ 0.745, y 0.11–0.89 of this box).
const HEAD: Route = {
  pts: [[-0.06, 0.14], [0.2, 0.03], [0.42, 0.3], [0.5, 0.74], [0.4, 1.0], [0.28, 0.8], [0.36, 0.5], [0.58, 0.3], [0.84, 0.36], [0.9, 0.66], [0.7, 0.98], [0.6, 0.84], [0.86, 0.74], [1.08, 0.6]],
  frontFrom: 11,
}
// 'skills': heading top-left, card on the left (x ≤ 0.56, from y ≈ 0.25); open space on the right.
const SKILLS: Route = {
  pts: [[1.06, 0.5], [0.84, 0.34], [0.66, 0.5], [0.76, 0.84], [0.93, 0.66], [0.8, 0.44], [0.64, 0.66], [0.44, 0.94], [0.2, 0.99]],
}
const PHONE: Route = {
  pts: [[-0.08, 0.1], [0.45, 0.02], [0.86, 0.14], [0.72, 0.3], [0.48, 0.24], [0.6, 0.1], [0.94, 0.3], [0.78, 0.62], [1.08, 0.8]],
}

function route(variant: LoopVariant, seed: number, phone: boolean): Route {
  if (phone) return variant === 'skills' ? { pts: PHONE.pts.map(([x, y]) => [1 - x, y * 0.4]) } : PHONE
  if (variant === 'skills') return SKILLS
  // Odd sections take the mirror image top-to-bottom, so neighbours don't repeat.
  return seed % 2 ? { ...HEAD, pts: HEAD.pts.map(([x, y]) => [x, 1 - y]) } : HEAD
}

/** Smooth path through the points (Catmull-Rom as cubic Béziers). */
function spline(p: Pt[]): string {
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(p.length - 1, i + 2)]
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}

// Cylinder shading: width factor and paint per layer, outermost first.
// `off` shifts a layer toward the light (top-left), `soft` blurs it into the one below.
const LAYERS = [
  { k: 1, paint: 'rim', opacity: 1, off: 0, soft: false },
  { k: 0.8, paint: 'body', opacity: 1, off: 0.04, soft: false },
  { k: 0.5, paint: 'core', opacity: 0.9, off: 0.1, soft: true },
  { k: 0.16, paint: '#f4f6ff', opacity: 0.85, off: 0.17, soft: true },
] as const

export function Loops({ seed = 0, variant = 'head', target }: { seed?: number; variant?: LoopVariant; target: RefObject<HTMLElement | null> }) {
  const id = useId().replace(/:/g, '')
  const box = useRef<HTMLDivElement>(null)
  const split = useRef(1) // arc-length fraction where the tube moves in front
  const reduce = useReducedMotion()
  // Starts blank as the section enters; fully drawn once its bottom is a little past mid-screen.
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.9', 'end 0.55'] })

  const paint = (p: number) => {
    const el = box.current
    if (!el) return
    const t = reduce ? 1 : Math.min(1, Math.max(0, p))
    const s0 = split.current
    const L = Math.max(0, t - s0)
    // Tube bodies have flat ends so the back and front parts meet without a seam; the
    // leading tip is a separate round dot (a near-zero dash with a round cap) at t.
    el.querySelectorAll<SVGPathElement>('path[data-kind]').forEach((path) => {
      const front = path.closest('[data-layer="front"]') !== null
      const on = front ? L >= 0.002 : t >= 0.002
      path.style.visibility = on ? 'visible' : 'hidden'
      if (path.dataset.kind === 'head') {
        path.style.strokeDasharray = '0.0001 3'
        path.style.strokeDashoffset = String(0.0001 - t)
      } else if (front) {
        // A dash of length L starting at s0 (negative offset moves the pattern forward).
        path.style.strokeDasharray = `${L} 3`
        path.style.strokeDashoffset = String(-s0)
      } else {
        path.style.strokeDasharray = '1 2'
        path.style.strokeDashoffset = String(1 - t)
      }
    })
  }

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight
      const r = route(variant, seed, w < 700)
      const px = r.pts.map(([x, y]) => [x * w, y * h] as Pt)
      const d = spline(px)
      const sw = Math.max(16, Math.min(38, w * 0.025))
      el.querySelectorAll('svg').forEach((svg) => svg.setAttribute('viewBox', `0 0 ${w} ${h}`))
      const paths = el.querySelectorAll<SVGPathElement>('path')
      // Measure where the front part starts, using one path as a ruler.
      split.current = 1
      if (r.frontFrom && paths[0]) {
        paths[0].setAttribute('d', spline(px.slice(0, r.frontFrom + 1)))
        const part = paths[0].getTotalLength()
        paths[0].setAttribute('d', d)
        split.current = part / (paths[0].getTotalLength() || 1)
      }
      paths.forEach((path) => {
        const off = -sw * Number(path.dataset.off)
        path.setAttribute('d', d)
        path.setAttribute('stroke-width', String(sw * Number(path.dataset.k)))
        path.setAttribute('transform', `translate(${off.toFixed(1)} ${off.toFixed(1)})`)
      })
      el.querySelector('feGaussianBlur')?.setAttribute('stdDeviation', String(sw * 0.09))
      paint(scrollYProgress.get())
    })
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, variant, reduce])

  useMotionValueEvent(scrollYProgress, 'change', paint)

  const svg = 'pointer-events-none absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_16px_18px_rgba(24,34,190,0.22)]'
  const layers = (['body', 'head'] as const).flatMap((kind) => LAYERS.map((l) => (
    <path
      key={kind + l.k}
      data-kind={kind}
      data-k={l.k}
      data-off={l.off}
      filter={l.soft ? `url(#soft${id})` : undefined}
      pathLength={1}
      fill="none"
      stroke={l.paint.startsWith('#') ? l.paint : `url(#${l.paint}${id})`}
      strokeOpacity={l.opacity}
      strokeLinecap={kind === 'head' ? 'round' : 'butt'}
      strokeLinejoin="round"
      style={{ visibility: 'hidden' }}
    />
  )))
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-10 md:-inset-y-16">
      <svg data-layer="back" className={`${svg} z-0`}>
        <defs>
          <linearGradient id={`rim${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#141fb4" />
            <stop offset="0.5" stopColor="#3418b0" />
            <stop offset="1" stopColor="#0f3fc4" />
          </linearGradient>
          <linearGradient id={`body${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2b3bff" />
            <stop offset="0.5" stopColor="#6a45ff" />
            <stop offset="1" stopColor="#1f84ff" />
          </linearGradient>
          <linearGradient id={`core${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6f86ff" />
            <stop offset="0.5" stopColor="#a58cff" />
            <stop offset="1" stopColor="#6cc6ff" />
          </linearGradient>
          <filter id={`soft${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2" />
          </filter>
        </defs>
        {layers}
      </svg>
      <svg data-layer="front" className={`${svg} z-30`}>
        {layers}
      </svg>
    </div>
  )
}
