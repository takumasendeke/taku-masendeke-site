import { Heatmap } from '../components/Heatmap'
import { BleedRule, Cross } from '../components/Marks'
import { Fade, SectionHead } from '../components/Reveal'
import { profile } from '../data'
import { pad } from '../lib/motion'

function Stat({ label, value, unit, big = false }: { label: string; value: string; unit?: string; big?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b border-line py-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`mono text-fg ${big ? 'text-[clamp(1.6rem,2.4vw,2.1rem)]' : 'text-[20px]'}`}>
        {value}
        {unit && <span className="ml-1.5 text-[11px] text-faint">{unit}</span>}
      </dd>
    </div>
  )
}

/** Records large on the left, the body's numbers compact on the right: open sheets, no boxes. */
function Numbers() {
  const t = profile.training
  return (
    <div className="mt-rhythm-2 grid gap-x-16 gap-y-rhythm lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-x-24">
      <Fade>
        <p className="label mb-5">Personal records</p>
        <dl className="relative grid border-t border-line-2 sm:grid-cols-2 sm:gap-x-10">
          <Cross className="left-0 top-0" />
          <Cross className="left-full top-0" />
          {t.benchmarks.map((b) => (
            <Stat key={b.label} {...b} big />
          ))}
        </dl>
      </Fade>
      <Fade delay={0.08}>
        <p className="label mb-5">Body</p>
        <dl className="relative border-t border-line-2">
          <Cross className="left-0 top-0" />
          <Cross className="left-full top-0" />
          {(t.body ?? []).map((b) => (
            <Stat key={b.label} {...b} />
          ))}
        </dl>
      </Fade>
      {t.sessions.length > 0 && (
        <Fade className="lg:col-span-2">
          <div className="mb-5 flex items-baseline justify-between">
            <p className="label">Training · 52 weeks</p>
            <span className="mono text-[10px] text-faint">MON → SUN</span>
          </div>
          <div className="border-t border-line-2 pt-6">
            <Heatmap sessions={t.sessions} />
          </div>
        </Fade>
      )}
    </div>
  )
}

/** The sports that came before the barbell, by stage of life: a full-bleed strip of columns. */
function Journey() {
  const j = profile.training.journey ?? []
  if (!j.length) return null
  const cols = j.length === 4 ? 4 : 3
  return (
    <div className="mt-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <h3 className="serif text-[clamp(2rem,3.6vw,3.25rem)]">The sporting thread</h3>
      </div>
      <BleedRule cols={cols} className="mt-rhythm" />
      <ol className={`mx-auto grid max-w-[1600px] px-5 sm:grid-cols-2 md:px-10 ${cols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {j.map((s, i) => (
          <li key={s.stage} className="border-b border-line py-8 sm:pr-6 last:border-b-0 lg:border-b-0 lg:border-r lg:px-6 lg:first:pl-0 lg:last:border-r-0">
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
      <BleedRule cols={cols} />
    </div>
  )
}

export function Sport() {
  return (
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="sport" index="01" label="Training & athletics" title="Sport" lede="Weightlifting and running now; tennis and table tennis before that." segment="sport" />
        <Numbers />
      </div>
      <Journey />
    </section>
  )
}
