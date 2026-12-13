import { useMemo } from 'react'

const DAY = 86_400_000
const iso = (d: Date) => d.toISOString().slice(0, 10)
const LEVEL = ['rgba(255,255,255,0.045)', 'rgba(197,168,128,0.32)', 'rgba(197,168,128,0.62)', '#c5a880']

/** Consistency matrix: weeks × weekdays, champagne-gold intensity. */
export function Heatmap({ sessions, weeks = 52 }: { sessions: string[]; weeks?: number }) {
  const data = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of sessions) counts.set(s, (counts.get(s) ?? 0) + 1)
    const today = new Date(iso(new Date()) + 'T00:00:00Z').getTime()
    const end = today + (6 - new Date(today).getUTCDay()) * DAY
    const start = end - (weeks * 7 - 1) * DAY
    const cols = Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const t = start + (w * 7 + d) * DAY
        const date = iso(new Date(t))
        return { date, n: counts.get(date) ?? 0, future: t > today }
      }),
    )
    let streak = 0
    for (let t = today; counts.has(iso(new Date(t))); t -= DAY) streak++
    const since = iso(new Date(start))
    const inRange = sessions.filter((s) => s >= since)
    return { cols, total: inRange.length, days: new Set(inRange).size, streak }
  }, [sessions, weeks])

  return (
    <div>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }} role="img" aria-label={`${data.total} sessions in ${weeks} weeks`}>
        {data.cols.map((col, i) => (
          <div key={i} className="grid gap-[2px]">
            {col.map((c) => (
              <span key={c.date} title={`${c.date} · ${c.n}`} className="aspect-square w-full" style={{ background: c.future ? 'transparent' : LEVEL[Math.min(c.n, 3)] }} />
            ))}
          </div>
        ))}
      </div>
      <dl className="mt-6 grid grid-cols-3 border-t border-hairline">
        {[
          ['Sessions', data.total],
          ['Training days', data.days],
          ['Current streak', data.streak],
        ].map(([k, v]) => (
          <div key={k} className="border-r border-hairline pt-4 pr-4 last:border-r-0 [&:not(:first-child)]:pl-4">
            <dt className="label">{k}</dt>
            <dd className="mono mt-2 text-[22px] text-ivory">{String(v).padStart(3, '0')}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
