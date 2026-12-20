import { Heatmap } from '../components/Heatmap'
import { Fade, SectionHead } from '../components/Reveal'
import { profile } from '../data'
import { pad } from '../lib/motion'

function Stat({ label, value, unit, big = false }: { label: string; value: string; unit?: string; big?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-line py-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mono text-fg ${big ? 'text-[26px]' : 'text-[20px]'}`}>
        {value}
        {unit && <span className="ml-1.5 text-[11px] text-faint">{unit}</span>}
      </dd>
    </div>
  )
}

function Numbers() {
  const t = profile.training
  return (
    <div className="mt-20 grid gap-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <Fade className="rounded-[1.75rem] bg-surface p-7 md:p-10">
        <p className="label mb-6">Personal records</p>
        <dl className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
          {t.benchmarks.map((b) => (
            <Stat key={b.label} {...b} big />
          ))}
        </dl>
      </Fade>
      <Fade delay={0.08} className="rounded-[1.75rem] bg-surface p-7 md:p-10">
        <p className="label mb-6">Body</p>
        <dl className="border-t border-line">
          {(t.body ?? []).map((b) => (
            <Stat key={b.label} {...b} />
          ))}
        </dl>
      </Fade>
      {t.sessions.length > 0 && (
        <Fade className="rounded-[1.75rem] bg-surface p-7 md:p-10 lg:col-span-2">
          <div className="mb-6 flex items-baseline justify-between">
            <p className="label">Training · 52 weeks</p>
            <span className="mono text-[10px] text-faint">MON → SUN</span>
          </div>
          <Heatmap sessions={t.sessions} />
        </Fade>
      )}
    </div>
  )
}

/** The sports that came before the barbell, by stage of life. */
function Journey() {
  const j = profile.training.journey ?? []
  if (!j.length) return null
  return (
    <div className="mt-24">
      <h3 className="serif text-[clamp(2rem,3.6vw,3.25rem)]">The sporting thread</h3>
      <ol className="mt-10 grid border-t border-line-2 sm:grid-cols-2 lg:grid-cols-4">
        {j.map((s, i) => (
          <li key={s.stage} className="border-b border-line py-7 sm:pr-6 lg:border-b-0 lg:border-r lg:px-6 lg:first:pl-0 lg:last:border-r-0">
            <Fade delay={i * 0.06}>
            <span className="mono text-[11px] text-accent">{pad(i + 1)}</span>
            <p className="serif mt-3 text-[26px]">{s.stage}</p>
            <p className="label mt-1 !normal-case !tracking-normal !text-[12px]">{s.place}</p>
            <ul className="mt-5 space-y-2 text-[14px] text-fg-soft">
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
            </Fade>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function Sport() {
  return (
    <section className="pb-28 md:pb-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="sport" index="02" label="Training & athletics" title="Sport" lede="Weightlifting and running now; tennis and table tennis before that." segment="sport" />
        <Numbers />
        <Journey />
      </div>
    </section>
  )
}
