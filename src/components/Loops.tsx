import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useId, useRef, type RefObject } from 'react'

/**
 * A blue coil ("loop-the-loops") drawn through a header's empty space. It is a helix around a
 * curved spine, seen from the side: the near half of every turn is drawn in front of the
 * content (z-30) and the far half behind it (z-0), so it weaves through the title and image.
 * Scrolling unspools it and turns it. The parent must be `relative isolate` and its content
 * `relative z-10`.
 */

type Pt = [number, number]
// Spines as cubic Bézier control points, in fractions of the container.
const SPINES: Pt[][] = [
  [[-0.04, 0.3], [0.3, -0.12], [0.58, 1.05], [1.04, 0.42]],
  [[-0.04, 0.62], [0.28, 1.08], [0.62, -0.1], [1.04, 0.5]],
  [[-0.04, 0.18], [0.42, 0.2], [0.5, 1.1], [1.04, 0.78]],
  // Starts beside a big heading's first line, swoops through the gap, then through the image.
  [[0.22, -0.06], [0.52, 0.02], [0.6, 0.5], [1.04, 0.3]],
]
// Phones stack the title over the image: keep the coil up around the title.
const PHONE: Pt[] = [[-0.04, 0.2], [0.35, -0.02], [0.7, 0.42], [1.04, 0.24]]

function bez(p: Pt[], t: number): Pt {
  const u = 1 - t
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]]
}

type Spine = { pts: Pt[]; tan: Pt[]; len: number }

/** Spine sampled at even arc length, with unit tangents. */
function sampleSpine(ctrl: Pt[], w: number, h: number, n = 400): Spine {
  const scaled = ctrl.map(([x, y]) => [x * w, y * h] as Pt)
  const raw: Pt[] = []
  const cum = [0]
  for (let i = 0; i <= 600; i++) {
    raw.push(bez(scaled, i / 600))
    if (i) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]))
  }
  const len = cum[600]
  const pts: Pt[] = []
  let j = 0
  for (let i = 0; i <= n; i++) {
    const target = (i / n) * len
    while (j < 599 && cum[j + 1] < target) j++
    const f = (target - cum[j]) / (cum[j + 1] - cum[j] || 1)
    pts.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * f, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * f])
  }
  const tan = pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as Pt
  })
  return { pts, tan, len }
}

/** Front and back path strings for the coil at a given scroll progress. */
function coil(sp: Spine, R: number, progress: number) {
  const n = sp.pts.length - 1
  // Loop size follows the tube radius, not the box, so loops look the same on any screen.
  const turns = Math.max(3, Math.round(sp.len / (R * 2.7)))
  const a = R * 1.15 // along-spine swing > pitch/2π, so each turn makes a loop
  const phase = progress * Math.PI * 7
  const reveal = Math.min(1, Math.max(0, (progress - 0.04) * 2.6))
  const end = Math.round(n * reveal)
  let front = '', back = ''
  let prev: { x: number; y: number; near: boolean } | null = null
  // Taper the tube in at both ends so it doesn't stop abruptly.
  for (let i = 0; i <= end; i++) {
    const s = i / n
    const th = 2 * Math.PI * turns * s + phase
    const taper = Math.min(1, s / 0.08, (1 - s) / 0.08 + 0.15)
    const [px, py] = sp.pts[i]
    const [tx, ty] = sp.tan[i]
    const nx = -ty, ny = tx
    const x = px + tx * a * Math.cos(th) * taper + nx * R * Math.sin(th) * taper
    const y = py + ty * a * Math.cos(th) * taper + ny * R * Math.sin(th) * taper
    const near = Math.sin(th) < 0
    const seg = `${x.toFixed(1)} ${y.toFixed(1)}`
    if (!prev || prev.near !== near) {
      const start = prev ? `M${prev.x.toFixed(1)} ${prev.y.toFixed(1)}L${seg}` : `M${seg}`
      if (near) front += start
      else back += start
    } else if (near) front += `L${seg}`
    else back += `L${seg}`
    prev = { x, y, near }
  }
  return { front, back }
}

export function Loops({ seed = 0, target }: { seed?: number; target: RefObject<HTMLElement | null> }) {
  const id = useId().replace(/:/g, '')
  const box = useRef<HTMLDivElement>(null)
  const backRef = useRef<SVGSVGElement>(null)
  const frontRef = useRef<SVGSVGElement>(null)
  const state = useRef<{ sp: Spine; R: number } | null>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target, offset: ['start end', 'end start'] })

  const paint = (p: number) => {
    const st = state.current
    if (!st) return
    const { front, back } = coil(st.sp, st.R, reduce ? 0.5 : p)
    for (const svg of [frontRef.current, backRef.current]) {
      if (!svg) continue
      const d = svg === frontRef.current ? front : back
      svg.querySelectorAll('path').forEach((el) => el.setAttribute('d', d))
    }
  }

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight
      for (const svg of [frontRef.current, backRef.current]) svg?.setAttribute('viewBox', `0 0 ${w} ${h}`)
      const R = Math.max(22, Math.min(64, h * 0.075, w * 0.07))
      state.current = { sp: sampleSpine(w < 700 ? PHONE : SPINES[seed % SPINES.length], w, h), R }
      el.querySelectorAll<SVGPathElement>('path[data-w]').forEach((p) => p.setAttribute('stroke-width', String(R * Number(p.dataset.w))))
      paint(scrollYProgress.get())
    })
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, reduce])

  useMotionValueEvent(scrollYProgress, 'change', paint)

  const svg = 'pointer-events-none absolute inset-0 h-full w-full overflow-visible'
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-10 md:-inset-y-16">
      <svg ref={backRef} className={`${svg} z-0`}>
        <path fill="none" stroke="#1a24b0" strokeOpacity={0.9} data-w="0.26" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg ref={frontRef} className={`${svg} z-30 drop-shadow-[0_14px_18px_rgba(43,59,255,0.28)]`}>
        <defs>
          <linearGradient id={`lg${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2b3bff" />
            <stop offset="0.5" stopColor="#5d86ff" />
            <stop offset="1" stopColor="#2b3bff" />
          </linearGradient>
        </defs>
        <path fill="none" stroke={`url(#lg${id})`} data-w="0.34" strokeLinecap="round" strokeLinejoin="round" />
        <path fill="none" stroke="#dfe3ff" strokeOpacity={0.55} data-w="0.08" strokeLinecap="round" strokeLinejoin="round" transform="translate(-1.5 -2.5)" />
      </svg>
    </div>
  )
}
