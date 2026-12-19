import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useId, useRef, type RefObject } from 'react'

/**
 * One thick blue tube that draws itself in as the section scrolls into view: it starts
 * blank, enters from the left edge, sweeps behind the title, throws one big loop and
 * runs on behind the image, coming out in front of it at the end (the part inside
 * `front` is redrawn above the content). The parent must be `relative isolate` and its
 * content `relative z-10`.
 */

type Pt = [number, number]
type Route = { pts: Pt[]; front: [number, number, number, number] } // front: x, y, w, h (fractions)

// Through-points in fractions of the container; the curve is a Catmull-Rom spline through them.
const WIDE: Route = {
  pts: [[-0.06, 0.12], [0.2, 0.02], [0.42, 0.28], [0.5, 0.74], [0.4, 1.04], [0.28, 0.82], [0.36, 0.52], [0.6, 0.34], [0.8, 0.5], [0.9, 0.9], [0.98, 1.08]],
  front: [0.72, 0.68, 0.4, 0.6],
}
const PHONE: Route = {
  pts: [[-0.08, 0.1], [0.45, 0.02], [0.86, 0.14], [0.72, 0.3], [0.48, 0.24], [0.6, 0.1], [0.94, 0.3], [0.78, 0.62], [1.08, 0.8]],
  front: [0, 0.5, 1.2, 0.6],
}

function route(seed: number, phone: boolean): Route {
  const r = phone ? PHONE : WIDE
  if (phone || seed % 2 === 0) return r
  // Odd sections take the mirror image top-to-bottom, so neighbours don't repeat.
  return { pts: r.pts.map(([x, y]) => [x, 1 - y]), front: [r.front[0], 1 - r.front[1] - r.front[3], r.front[2], r.front[3]] }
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

export function Loops({ seed = 0, target }: { seed?: number; target: RefObject<HTMLElement | null> }) {
  const id = useId().replace(/:/g, '')
  const box = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  // Starts blank as the section enters; fully drawn once its bottom is a little past mid-screen.
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.9', 'end 0.55'] })

  const paint = (p: number) => {
    const el = box.current
    if (!el) return
    const t = reduce ? 1 : Math.min(1, Math.max(0, p))
    el.querySelectorAll<SVGPathElement>('path').forEach((path) => {
      path.style.strokeDashoffset = String(1 - t)
      path.style.visibility = t < 0.002 ? 'hidden' : 'visible'
    })
  }

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = el.clientHeight
      const r = route(seed, w < 700)
      const d = spline(r.pts.map(([x, y]) => [x * w, y * h]))
      const sw = Math.max(14, Math.min(34, w * 0.022))
      el.querySelectorAll('svg').forEach((svg) => svg.setAttribute('viewBox', `0 0 ${w} ${h}`))
      el.querySelectorAll<SVGPathElement>('path').forEach((path) => {
        path.setAttribute('d', d)
        path.setAttribute('stroke-width', String(sw))
      })
      const rect = el.querySelector('rect')
      if (rect) {
        const [fx, fy, fw, fh] = r.front
        rect.setAttribute('x', String(fx * w))
        rect.setAttribute('y', String(fy * h))
        rect.setAttribute('width', String(fw * w))
        rect.setAttribute('height', String(fh * h))
      }
      paint(scrollYProgress.get())
    })
    ro.observe(el)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, reduce])

  useMotionValueEvent(scrollYProgress, 'change', paint)

  const svg = 'pointer-events-none absolute inset-0 h-full w-full overflow-visible'
  const tube = { fill: 'none', stroke: `url(#tube${id})`, strokeLinecap: 'round', strokeLinejoin: 'round', pathLength: 1, strokeDasharray: '1 1', style: { strokeDashoffset: 1, visibility: 'hidden' } } as const
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-10 md:-inset-y-16">
      <svg className={`${svg} z-0`}>
        <defs>
          <linearGradient id={`tube${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2433ff" />
            <stop offset="0.55" stopColor="#4d6bff" />
            <stop offset="1" stopColor="#2b3bff" />
          </linearGradient>
          <clipPath id={`front${id}`}>
            <rect />
          </clipPath>
        </defs>
        <path {...tube} />
      </svg>
      <svg className={`${svg} z-30`}>
        <path {...tube} clipPath={`url(#front${id})`} />
      </svg>
    </div>
  )
}
