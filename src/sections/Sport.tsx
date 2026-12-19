import { ArrowDown, ArrowUp } from 'lucide-react'
import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Heatmap } from '../components/Heatmap'
import { SectionHead } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { isTodo, profile, wiki, type SportRecord } from '../data'
import { lux } from '../lib/motion'

function Telemetry() {
  return (
    <div className="mt-20 grid gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <div className="rounded-[1.75rem] bg-surface p-7 md:p-10">
        <div className="mb-6 flex items-baseline justify-between">
          <p className="label">Training telemetry · 52 weeks</p>
          <span className="mono text-[10px] text-faint">MON → SUN</span>
        </div>
        <Heatmap sessions={profile.training.sessions} />
      </div>
      <div className="rounded-[1.75rem] bg-surface p-7 md:p-10">
        <p className="label mb-6">Records</p>
        <dl className="border-t border-line">
          {profile.training.benchmarks.map((b) => (
            <div key={b.label} className="flex items-baseline justify-between border-b border-line py-4">
              <dt className="text-[13px] text-muted">{b.label}</dt>
              <dd className="mono text-[20px] text-fg">
                {b.value}
                {b.unit && <span className="ml-1.5 text-[11px] text-faint">{b.unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}

type SortKey = 'ageRange' | 'sport' | 'team' | 'institution' | 'role' | 'years'
const COLS: { key: SortKey; label: string }[] = [
  { key: 'ageRange', label: 'Ages' },
  { key: 'sport', label: 'Sport' },
  { key: 'team', label: 'Team' },
  { key: 'institution', label: 'Institution' },
  { key: 'role', label: 'Position / milestone' },
  { key: 'years', label: 'Years' },
]
const STAGES: SportRecord['stage'][] = ['Pre-School', 'Primary School', 'High School', 'University', 'Adult']

function Ledger() {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'ageRange', dir: 1 })
  const rows = useMemo(() => {
    const v = (r: SportRecord) => (sort.key === 'ageRange' ? String(parseInt(r.ageRange)).padStart(3, '0') : isTodo(r[sort.key]) ? '~' : r[sort.key].toLowerCase())
    return [...wiki.athletics].sort((a, b) => v(a).localeCompare(v(b)) * sort.dir)
  }, [sort])

  return (
    <section id="athletics" className="scroll-mt-24 pt-24">
      <h3 className="serif text-[clamp(2rem,3.6vw,3.25rem)]">Athletics & Teams</h3>
      <p className="mt-4 max-w-xl text-[14px] text-muted">Every sport played, by age bracket and the team represented. Select a column to sort.</p>

      <div className="mt-10 overflow-x-auto border-t border-line-2" data-lenis-prevent-horizontal>
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-b border-line-2">
              <th className="label !text-[10px] w-16 py-3 font-medium">No.</th>
              {COLS.map((c) => (
                <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className="py-3 pr-4 font-medium">
                  <button type="button" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (-s.dir as 1 | -1) : 1 }))} className={`label !text-[10px] inline-flex items-center gap-1.5 ${sort.key === c.key ? '!text-fg' : ''}`}>
                    {c.label}
                    {sort.key === c.key && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" strokeWidth={1.25} /> : <ArrowDown className="h-3 w-3" strokeWidth={1.25} />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <motion.tr layout key={`${r.stage}-${r.ageRange}-${r.sport}`} transition={lux(0.6)} className="border-b border-line text-[13px]">
                <td className="mono py-4 text-[11px] text-accent">{String(i + 1).padStart(2, '0')}</td>
                <td className="mono py-4 pr-4 text-fg-soft">{r.ageRange}</td>
                <td className="py-4 pr-4 text-fg">
                  <Txt>{r.sport}</Txt>
                </td>
                <td className="py-4 pr-4 text-muted">
                  <Txt>{r.team}</Txt>
                </td>
                <td className="py-4 pr-4 text-muted">
                  <Txt>{r.institution}</Txt>
                </td>
                <td className="py-4 pr-4 text-muted">
                  <Txt>{r.highlight && !isTodo(r.role) ? `${r.role} — ${r.highlight}` : r.role}</Txt>
                </td>
                <td className="mono py-4 text-[12px] text-muted">
                  <Txt>{r.years}</Txt>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Age scale */}
      <div className="mt-10">
        <p className="label mb-4">Timeline by age</p>
        <div className="relative h-16 border-b border-line">
          {wiki.athletics.map((a, i) => {
            const [lo, hi] = a.ageRange.replace('+', '–30').split('–').map(Number)
            const L = ((lo - 3) / 27) * 100
            const W = Math.max(2, ((hi - lo) / 27) * 100)
            return (
              <motion.span
                key={i}
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={lux(1.4, i * 0.1)}
                className="absolute h-px origin-left bg-accent"
                style={{ left: `${L}%`, width: `${Math.min(W, 100 - L)}%`, top: 14 + (i % 3) * 12 }}
                title={`${STAGES.includes(a.stage) ? a.stage : ''} · ${a.ageRange}`}
              />
            )
          })}
        </div>
        <div className="relative mt-2 h-4">
          {[3, 6, 13, 18, 22, 30].map((age) => (
            <span key={age} className="mono absolute -translate-x-1/2 text-[10px] text-faint" style={{ left: `${((age - 3) / 27) * 100}%` }}>
              {age === 30 ? '30+' : age}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Sport() {
  return (
    <section className="pb-28 md:pb-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="sport" index="02" label="Training & athletics" title="Sport" lede="Training sessions over the last year, personal records, and every team played for." segment="sport" />
        <Telemetry />
        <Ledger />
      </div>
    </section>
  )
}
