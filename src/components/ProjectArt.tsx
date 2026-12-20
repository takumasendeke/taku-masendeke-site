import { useId, type JSX } from 'react'
import type { Project, ProjectCategory } from '../data'

const TINT: Record<ProjectCategory, [string, string]> = {
  RF: ['#2b3bff', '#b9c2ff'],
}

const W = 400
const H = 300
const ink = (o: number) => ({ stroke: 'white', strokeOpacity: o, fill: 'none', vectorEffect: 'non-scaling-stroke' as const })

/** Yagi–Uda: reflector, driven element (with its feed gap) and directors on a boom, beam leaving to the right. */
function Yagi() {
  // Five elements, as in the Feko model: reflector, driven element (fed at the gap), three directors.
  const els = [
    { x: 96, h: 70 },
    { x: 146, h: 64, fed: true },
    { x: 198, h: 57 },
    { x: 246, h: 53 },
    { x: 292, h: 49 },
  ]
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => {
        const r = 34 + i * 24
        const a = (38 * Math.PI) / 180
        return <path key={i} d={`M ${300 + r * Math.cos(a)} ${150 - r * Math.sin(a)} A ${r} ${r} 0 0 1 ${300 + r * Math.cos(a)} ${150 + r * Math.sin(a)}`} {...ink(0.5 - i * 0.07)} strokeWidth={1} />
      })}
      <line x1={70} y1={150} x2={318} y2={150} {...ink(0.85)} strokeWidth={1.5} />
      {els.map((e) =>
        e.fed ? (
          <g key={e.x}>
            <line x1={e.x} y1={150 - e.h} x2={e.x} y2={146} {...ink(0.95)} strokeWidth={1.5} />
            <line x1={e.x} y1={154} x2={e.x} y2={150 + e.h} {...ink(0.95)} strokeWidth={1.5} />
            <circle cx={e.x} cy={150} r={3.5} fill="white" />
          </g>
        ) : (
          <line key={e.x} x1={e.x} y1={150 - e.h} x2={e.x} y2={150 + e.h} {...ink(0.8)} strokeWidth={1.5} />
        ),
      )}
    </>
  )
}

/** Smith chart: resistance circles, reactance arcs, and a load walked to the centre. */
function Smith() {
  const cx = 200
  const cy = 150
  const R = 112
  const z = { r: 0.3, x: 0.7 }
  // Γ = (z − 1) / (z + 1)
  const d = (z.r + 1) ** 2 + z.x ** 2
  const gr = (z.r * z.r - 1 + z.x * z.x) / d
  const gi = (2 * z.x) / d
  const p = { x: cx + R * gr, y: cy - R * gi }
  const clip = useId()
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={R} />
        </clipPath>
      </defs>
      <circle cx={cx} cy={cy} r={R} {...ink(0.8)} strokeWidth={1.2} />
      <line x1={cx - R} y1={cy} x2={cx + R} y2={cy} {...ink(0.55)} strokeWidth={1} />
      {[0.33, 1, 3].map((r) => (
        <circle key={r} cx={cx + (R * r) / (1 + r)} cy={cy} r={R / (1 + r)} {...ink(0.5)} strokeWidth={1} />
      ))}
      <g clipPath={`url(#${clip})`}>
        {[0.5, 1, 2].flatMap((x) => [x, -x]).map((x) => (
          <circle key={x} cx={cx + R} cy={cy - R / x} r={R / Math.abs(x)} {...ink(0.35)} strokeWidth={1} />
        ))}
      </g>
      <path d={`M ${p.x} ${p.y} C ${p.x + 70} ${p.y - 10}, ${cx + 60} ${cy - 40}, ${cx} ${cy}`} {...ink(0.95)} strokeWidth={1.6} strokeDasharray="5 4" />
      <circle cx={p.x} cy={p.y} r={4.5} fill="white" />
      <circle cx={cx} cy={cy} r={6} {...ink(0.95)} strokeWidth={1.6} />
      <circle cx={cx} cy={cy} r={2} fill="white" />
    </>
  )
}

/** Transmission line into a mismatched load: the standing-wave envelope and a few instants of the wave. */
function Line() {
  const x0 = 24
  const x1 = 330
  const G = 0.5
  const lam = 150
  const amp = 30
  const pts = (f: (d: number) => number) =>
    Array.from({ length: 121 }, (_, i) => {
      const x = x0 + ((x1 - x0) * i) / 120
      return `${x.toFixed(1)},${(150 - amp * f(((x1 - x) * 2 * Math.PI) / lam)).toFixed(1)}`
    }).join(' ')
  const env = (bd: number) => Math.sqrt(1 + G * G + 2 * G * Math.cos(2 * bd))
  return (
    <>
      <line x1={x0} y1={96} x2={x1} y2={96} {...ink(0.75)} strokeWidth={1.5} />
      <line x1={x0} y1={204} x2={x1} y2={204} {...ink(0.75)} strokeWidth={1.5} />
      <rect x={x1} y={124} width={30} height={52} rx={4} {...ink(0.9)} strokeWidth={1.5} />
      <line x1={x1} y1={96} x2={x1 + 15} y2={96} {...ink(0.75)} strokeWidth={1.5} />
      <line x1={x1 + 15} y1={96} x2={x1 + 15} y2={124} {...ink(0.75)} strokeWidth={1.5} />
      <line x1={x1} y1={204} x2={x1 + 15} y2={204} {...ink(0.75)} strokeWidth={1.5} />
      <line x1={x1 + 15} y1={176} x2={x1 + 15} y2={204} {...ink(0.75)} strokeWidth={1.5} />
      <polyline points={pts(env)} {...ink(0.95)} strokeWidth={1.6} />
      <polyline points={pts((bd) => -env(bd))} {...ink(0.95)} strokeWidth={1.6} />
      {[0, 1, 2].map((k) => {
        const wt = (k * Math.PI) / 3
        return <polyline key={k} points={pts((bd) => Math.cos(bd + wt) + G * Math.cos(-bd + wt))} {...ink(0.45 - k * 0.1)} strokeWidth={1} />
      })}
    </>
  )
}

/** Two-ray model: a mast, a receiver, the direct ray and the ray reflected off sloping ground, with interference fringes. */
function TwoRay() {
  const g = (x: number) => 252 - 0.1 * x
  const tx = { x: 64, y: 84 }
  const rx = { x: 334, y: 168 }
  // Mirror the transmitter in the ground line y = 252 − 0.1x, then meet the ground on the way to the receiver.
  const a = 0.1
  const b = 1
  const c = -252
  const k = (a * tx.x + b * tx.y + c) / (a * a + b * b)
  const im = { x: tx.x - 2 * a * k, y: tx.y - 2 * b * k }
  const t = (a * im.x + b * im.y + c) / (a * (im.x - rx.x) + b * (im.y - rx.y))
  const hit = { x: im.x + t * (rx.x - im.x), y: im.y + t * (rx.y - im.y) }
  const clip = useId()
  return (
    <>
      <defs>
        <clipPath id={clip}>
          <polygon points={`0,0 ${W},0 ${W},${g(W)} 0,${g(0)}`} />
        </clipPath>
      </defs>
      {/* Fringes: where the two rays reinforce and cancel, above the ground only. */}
      <g clipPath={`url(#${clip})`}>
        {Array.from({ length: 12 }, (_, i) => {
          const r = 40 + i * 26
          return <circle key={i} cx={tx.x} cy={tx.y} r={r} {...ink(0.08 + 0.16 * Math.abs(Math.cos(i * 0.9)))} strokeWidth={6} />
        })}
      </g>
      <line x1={0} y1={g(0)} x2={W} y2={g(W)} {...ink(0.85)} strokeWidth={1.5} />
      <line x1={tx.x} y1={g(tx.x)} x2={tx.x} y2={tx.y} {...ink(0.9)} strokeWidth={1.5} />
      <path d={`M ${tx.x - 9} ${tx.y - 12} L ${tx.x} ${tx.y} L ${tx.x + 9} ${tx.y - 12}`} {...ink(0.9)} strokeWidth={1.5} />
      <line x1={rx.x} y1={g(rx.x)} x2={rx.x} y2={rx.y} {...ink(0.9)} strokeWidth={1.5} />
      <circle cx={rx.x} cy={rx.y} r={4} fill="white" />
      <line x1={tx.x} y1={tx.y} x2={rx.x} y2={rx.y} {...ink(0.95)} strokeWidth={1.6} />
      <polyline points={`${tx.x},${tx.y} ${hit.x.toFixed(1)},${hit.y.toFixed(1)} ${rx.x},${rx.y}`} {...ink(0.95)} strokeWidth={1.6} strokeDasharray="5 4" />
      <circle cx={hit.x} cy={hit.y} r={3} fill="white" />
    </>
  )
}

const MOTIF: Record<Project['art'], () => JSX.Element> = { yagi: Yagi, match: Smith, line: Line, tworay: TwoRay }

/** Generated cover for an RF project until a screenshot is chosen: the idea of the project, drawn in white on the accent. */
export function ProjectArt({ category, art, seed }: { category: ProjectCategory; art: Project['art']; seed: number }) {
  const [a, b] = TINT[category]
  const Motif = MOTIF[art]
  return (
    <div className="relative h-full w-full" style={{ background: `radial-gradient(120% 90% at ${20 + ((seed * 23) % 60)}% 110%, ${b} 0%, ${a} 62%)` }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        <Motif />
      </svg>
    </div>
  )
}
