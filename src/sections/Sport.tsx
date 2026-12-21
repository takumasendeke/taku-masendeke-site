import { Heatmap } from '../components/Heatmap'
import { Cross } from '../components/Marks'
import { Fade, SectionHead } from '../components/Reveal'
import { profile } from '../data'
import { BANDS, fill } from '../life/palette'
import { pad } from '../lib/motion'

/** One number: records large in the wide face with a colour dot, the body's numbers compact. */
function Stat({ label, value, unit, big = false, dot }: { label: string; value: string; unit?: string; big?: boolean; dot?: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-line py-4">
      <dt className="text-[13px] text-muted">
        {dot && <span aria-hidden className={`mr-2.5 inline-block h-2 w-2 rounded-full ${dot}`} />}
        {label}
      </dt>
      <dd className={`text-fg ${big ? 'wide text-[clamp(1.6rem,2.4vw,2.1rem)]' : 'mono text-[20px]'}`}>
        {value}
        {unit && <span className="ml-1.5 font-sans text-[11px] font-medium tracking-normal text-faint [font-stretch:100%]">{unit}</span>}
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
          {t.benchmarks.map((b, i) => (
            <Stat key={b.label} {...b} big dot={fill(i)} />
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

/** The sports that came before the barbell, by stage of life: a row of colour cards, ink on colour. */
function Journey() {
  const j = profile.training.journey ?? []
  if (!j.length) return null
  return (
    <div className="mx-auto mt-rhythm-2 max-w-[1600px] px-5 md:px-10">
      <h3 className="wide text-[clamp(1.9rem,3.4vw,3.25rem)]">The sporting thread</h3>
      <ol className={`mt-rhythm grid gap-3 sm:grid-cols-2 ${j.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
        {j.map((s, i) => (
          <li key={s.stage}>
            <Fade delay={i * 0.06} className={`flex h-full flex-col rounded-[1.75rem] p-7 text-life-ink md:rounded-[2rem] md:p-8 ${fill(i)}`}>
              <span className="mono self-start rounded-full bg-life-ink px-2.5 py-1 text-[10px] text-life-paper">{pad(i + 1)}</span>
              <p className="wide mt-10 text-[clamp(1.6rem,2.1vw,2rem)]">{s.stage}</p>
              <p className="mt-2 text-[12px] font-medium tracking-[0.14em] uppercase">{s.place}</p>
              <ul className="mt-6 space-y-2 border-t border-life-ink/25 pt-5 text-[14px]">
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
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="sport" index="01" label="Training & athletics" title="Sport" lede="Weightlifting and running now; tennis and table tennis before that." segment="sport" bands={BANDS.sport} wide />
        <Numbers />
      </div>
      <Journey />
    </section>
  )
}
