import type { ProjectCategory } from '../data'

const TINT: Record<ProjectCategory, [string, string]> = {
  RF: ['#2b3bff', '#b9c2ff'],
}

/** Generated cover for an RF work until a photograph is added: radiating rings or propagating waves. */
export function ProjectArt({ category, seed }: { category: ProjectCategory; seed: number }) {
  const [a, b] = TINT[category]
  const motif =
    seed % 2
      ? Array.from({ length: 9 }, (_, i) => <circle key={i} cx="18" cy="50" r={10 + i * 11} fill="none" stroke="white" strokeOpacity={0.55 - i * 0.05} strokeWidth="0.5" />)
      : Array.from({ length: 7 }, (_, k) => {
          const pts = Array.from({ length: 101 }, (_, i) => `${i},${50 + Math.sin(i / (6 + k) + k + seed) * (6 + k * 4)}`).join(' ')
          return <polyline key={k} points={pts} fill="none" stroke="white" strokeOpacity={0.6 - k * 0.07} strokeWidth="0.5" />
        })
  return (
    <div className="relative h-full w-full" style={{ background: `radial-gradient(120% 90% at ${20 + ((seed * 23) % 60)}% 110%, ${b} 0%, ${a} 62%)` }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        {motif}
      </svg>
    </div>
  )
}
