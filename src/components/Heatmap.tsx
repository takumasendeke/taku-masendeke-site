import { useMemo } from 'react'

const DAY = 86_400_000
const LEVELS = ['bg-white/[0.05]', 'bg-go/35', 'bg-go/65', 'bg-go']

function iso(d: Date) {
  return d.toISOString().slice(0, 10)
}

/** GitHub-style 52-week activity grid from a list of ISO session dates. */
export function Heatmap({ sessions, weeks = 52, compact = false }: { sessions: string[]; weeks?: number; compact?: boolean }) {
  const { grid, total, streak } = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of sessions) counts.set(s, (counts.get(s) ?? 0) + 1)
    const today = new Date(iso(new Date()) + 'T00:00:00Z')
    const end = today.getTime() + (6 - today.getUTCDay()) * DAY // end on Saturday
    const start = end - (weeks * 7 - 1) * DAY
    const grid: { date: string; n: number; future: boolean }[][] = []
    for (let w = 0; w < weeks; w++) {
      const col = []
      for (let d = 0; d < 7; d++) {
        const t = start + (w * 7 + d) * DAY
        const date = iso(new Date(t))
        col.push({ date, n: counts.get(date) ?? 0, future: t > today.getTime() })
      }
      grid.push(col)
    }
    let streak = 0
    for (let t = today.getTime(); counts.has(iso(new Date(t))); t -= DAY) streak++
    const since = iso(new Date(start))
    const total = sessions.filter((s) => s >= since).length
    return { grid, total, streak }
  }, [sessions, weeks])

  const cell = `aspect-square w-full ${compact ? 'rounded-[2px]' : 'rounded-[3px]'}`
  return (
    <div>
      <div className={`grid ${compact ? 'gap-[2px]' : 'gap-[3px]'}`} style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))`, maxWidth: weeks * (compact ? 12 : 16) }} role="img" aria-label={`${total} training sessions in the last ${weeks} weeks`}>
        {grid.map((col, i) => (
          <div key={i} className={`grid ${compact ? 'gap-[2px]' : 'gap-[3px]'}`}>
            {col.map((c) => (
              <span key={c.date} title={`${c.date}: ${c.n} session${c.n === 1 ? '' : 's'}`} className={`${cell} ${c.future ? 'opacity-0' : LEVELS[Math.min(c.n, 3)]}`} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-5 text-[12px] text-ink-3">
        <span>
          <span className="font-semibold text-ink">{total}</span> sessions / yr
        </span>
        <span>
          <span className="font-semibold text-ink">{streak}</span> day streak
        </span>
      </div>
    </div>
  )
}
