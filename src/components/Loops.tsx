import { useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react'
import { useEffect, useRef, type RefObject } from 'react'

/**
 * One thick, flat-coloured tube that draws itself in as its section scrolls into view.
 * It starts blank, enters from the left edge, sweeps behind the title and throws one big
 * loop that crosses over itself (the shape the owner chose), then runs out at the bottom.
 * Each section gets a slightly different shade of the accent, light near the top of the
 * page and deeper further down (`tone`). On Worldview the tube is a band of colours instead
 * (`bands`, outer → inner: stroke classes): one stroke per colour on the same route, each
 * narrower than the last, so the tube shows concentric stripes like the poster's rings.
 *
 * It never touches a photograph: the route is fitted into the free part of the header,
 * which is the area to the left of the photo on wide screens and the area above it on
 * phones. Photos are the `[data-photo]` elements inside the target (`SettlePlate`);
 * `[data-loop-avoid]` marks dense copy it must stay off in the same way (the skills grid).
 * The tube sits behind the text. No filters or shadows: they repaint on every scroll
 * frame. The parent must be `relative isolate` and its content `relative z-10`.
 */

type Pt = [number, number]
export type LoopVariant = 'head' | 'skills'

// Two ends of the accent ramp (the accent's hue, light → deep).
const LIGHT = [176, 184, 255]
const DEEP = [58, 74, 255]
const shade = (tone: number) => {
  const k = Math.min(1, Math.max(0, tone))
  const c = LIGHT.map((v, i) => Math.round(v + (DEEP[i] - v) * k))
  return `rgb(${c[0]} ${c[1]} ${c[2]})`
}

// Through-points in fractions of the free area; the curve is a Catmull-Rom spline through them.
const WIDE: Pt[] = [[-0.06, 0.12], [0.2, 0.02], [0.42, 0.28], [0.5, 0.72], [0.4, 0.97], [0.28, 0.8], [0.36, 0.52], [0.6, 0.34], [0.8, 0.46], [0.93, 0.74], [0.97, 1.02]]
const PHONE: Pt[] = [[-0.08, 0.12], [0.45, 0.03], [0.86, 0.18], [0.72, 0.4], [0.48, 0.32], [0.6, 0.13], [0.94, 0.38], [0.8, 0.78], [1.1, 0.98]]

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

// Width of each band's stroke as a fraction of the whole tube, outer → inner (up to four).
const BAND_W = [1, 0.7, 0.4, 0.12]

export function Loops({ seed = 0, variant = 'head', tone = 0.5, bands, target }: { seed?: number; variant?: LoopVariant; tone?: number; bands?: readonly string[]; target: RefObject<HTMLElement | null> }) {
  const box = useRef<HTMLDivElement>(null)
  const last = useRef(-1) // last painted progress
  const reduce = useReducedMotion()
  // Starts blank as the section enters; fully drawn once its bottom is a little past mid-screen.
  const { scrollYProgress } = useScroll({ target, offset: ['start 0.9', 'end 0.55'] })

  const paint = (p: number) => {
    const paths = box.current?.querySelectorAll('path')
    if (!paths?.length) return
    const t = reduce ? 1 : Math.min(1, Math.max(0, p))
    if (t === last.current) return
    last.current = t
    paths.forEach((path) => {
      path.style.visibility = t >= 0.002 ? 'visible' : 'hidden'
      path.style.strokeDashoffset = String(1 - t)
    })
  }

  useEffect(() => {
    const el = box.current
    const host = target.current
    if (!el || !host) return
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight
      const b = el.getBoundingClientRect()
      // A banded tube is thicker, so each of its stripes still reads.
      const sw = bands ? Math.max(26, Math.min(56, w * 0.036)) : Math.max(14, Math.min(34, w * 0.022))
      const pad = sw / 2 + 18 // keep the tube's edge this far from a photo
      // What the tube keeps clear of: photos (`SettlePlate`) and dense copy (`data-loop-avoid`).
      // The plate's own box is used (its image scales inside it, clipped), so a settling
      // photo never grows into the tube.
      let left = w, top = h
      const avoid = host.querySelectorAll<HTMLElement>('[data-photo],[data-loop-avoid]')
      avoid.forEach((ph) => {
        const r = ph.getBoundingClientRect()
        left = Math.min(left, r.left - b.left - pad)
        top = Math.min(top, r.top - b.top - pad)
      })
      // The free area: left of them when they sit at the side, above them wherever the
      // layout has stacked them under the title (phones, the skills strip below lg).
      const above = avoid.length ? left < w * 0.3 : w < 700
      let fx1 = above ? w : left
      const fy1 = above ? top : h
      if (variant === 'skills' && !above) fx1 = Math.min(fx1, w * 0.86)
      // A tall, narrow free area (tablets, the skills strip) takes the phone route, whose
      // loop stays round there; the wide route would be squeezed thin.
      const route = above || fx1 / fy1 < (variant === 'skills' ? 1.1 : 0.75) ? PHONE : WIDE
      const odd = !above && seed % 2 === 1 // odd sections take the mirror image top-to-bottom
      const pts = route.map(([x, y]) => [(above ? x : Math.min(x, 1)) * fx1, (odd ? 1 - y : y) * fy1] as Pt)
      el.querySelector('svg')?.setAttribute('viewBox', `0 0 ${w} ${h}`)
      const d = spline(pts)
      el.querySelectorAll('path').forEach((path, i) => {
        path.setAttribute('d', d)
        path.setAttribute('stroke-width', String(sw * (bands ? BAND_W[i] : 1)))
      })
      last.current = -1
      paint(scrollYProgress.get())
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    document.fonts?.ready.then(measure)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, variant, reduce, bands])

  useMotionValueEvent(scrollYProgress, 'change', paint)

  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-x-0 -inset-y-10 md:-inset-y-16 print:hidden">
      <svg className="pointer-events-none absolute inset-0 z-0 h-full w-full overflow-visible">
        {(bands?.slice(0, BAND_W.length) ?? [null]).map((c, i) => (
          <path key={i} pathLength={1} fill="none" className={c ?? undefined} stroke={c ? undefined : shade(tone)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" style={{ strokeDashoffset: 1, visibility: 'hidden' }} />
        ))}
      </svg>
    </div>
  )
}
