import type { ProjectCategory } from '../data'

const TINT: Record<ProjectCategory, [string, string]> = {
  RF: ['#2b3bff', '#b9c2ff'],
  FPGA: ['#0e0f12', '#7d86ff'],
  'Physical Design': ['#1d2a6b', '#e2b9ff'],
  'Signal Processing': ['#2b3bff', '#ffd6b8'],
  Embedded: ['#0e0f12', '#c9f2df'],
}

/** Generated cover for a work until a photograph or render is added: a motif per discipline. */
export function ProjectArt({ category, seed }: { category: ProjectCategory; seed: number }) {
  const [a, b] = TINT[category]
  const motif = (() => {
    switch (category) {
      case 'RF':
        return Array.from({ length: 9 }, (_, i) => <circle key={i} cx="18" cy="50" r={10 + i * 11} fill="none" stroke="white" strokeOpacity={0.55 - i * 0.05} strokeWidth="0.5" />)
      case 'FPGA':
      case 'Physical Design':
        return Array.from({ length: 64 }, (_, i) => {
          const x = (i % 8) * 12.5 + 1
          const y = Math.floor(i / 8) * 12.5 + 1
          const on = ((i * 7 + seed * 13) % 5) < 2
          return <rect key={i} x={x} y={y} width="10.5" height="10.5" rx="1.5" fill={on ? 'white' : 'none'} fillOpacity={0.35} stroke="white" strokeOpacity="0.35" strokeWidth="0.3" />
        })
      case 'Signal Processing':
        return Array.from({ length: 7 }, (_, k) => {
          const pts = Array.from({ length: 101 }, (_, i) => `${i},${50 + Math.sin(i / (6 + k) + k + seed) * (6 + k * 4)}`).join(' ')
          return <polyline key={k} points={pts} fill="none" stroke="white" strokeOpacity={0.6 - k * 0.07} strokeWidth="0.5" />
        })
      default:
        return Array.from({ length: 121 }, (_, i) => <circle key={i} cx={(i % 11) * 9.5 + 2.5} cy={Math.floor(i / 11) * 9.5 + 2.5} r={((i + seed) % 4) * 0.4 + 0.4} fill="white" fillOpacity="0.55" />)
    }
  })()
  return (
    <div className="relative h-full w-full" style={{ background: `radial-gradient(120% 90% at ${20 + ((seed * 23) % 60)}% 110%, ${b} 0%, ${a} 62%)` }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        {motif}
      </svg>
    </div>
  )
}
