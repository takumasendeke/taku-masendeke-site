import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { Reveal } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { philosophy, type Essay } from '../data'
import { renderWikiText } from '../lib/wikiText'

function EssayBlock({ essay, n }: { essay: Essay; n: number }) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'start 30%'] })
  const opacity = useTransform(scrollYProgress, [0, 1], [0.25, 1])

  return (
    <section ref={ref} id={essay.id} className="scroll-mt-24 border-t border-hairline py-20 sm:py-28">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">
            {String(n).padStart(2, '0')} · {essay.kicker}
          </p>
          <h2 className="display mt-3 text-[clamp(2.25rem,5vw,3.5rem)]">{essay.title}</h2>
          <motion.p style={{ opacity }} className="mt-6 text-[clamp(1.2rem,2.2vw,1.6rem)] font-medium leading-snug tracking-tight text-ink">
            {essay.thesis}
          </motion.p>
        </div>
        <div>
          {essay.sections.map((s) => (
            <Reveal key={s.heading}>
              <div className="mb-10">
                <h3 className="text-[19px] font-semibold tracking-tight">{s.heading}</h3>
                {s.body.map((p, i) => (
                  <p key={i} className="mt-3 text-[16px] leading-[1.8] text-ink-2">
                    {p.includes('TODO') ? <Txt>{p}</Txt> : renderWikiText(p.replace('David Benatar', '[[benatar|David Benatar]]'))}
                  </p>
                ))}
              </div>
            </Reveal>
          ))}
          {essay.references && (
            <Reveal>
              <div className="rounded-2xl bg-white/[0.03] p-5 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
                <p className="eyebrow mb-3">Further reading</p>
                <ul className="space-y-2 text-[14px]">
                  {essay.references.map((r) => (
                    <li key={r.work} className="text-ink-2">
                      <span className="text-ink">{r.author}</span> — <em>{r.work}</em>
                      {r.year && <span className="text-ink-3"> ({r.year})</span>}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}

export function Worldview() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-dock pt-28 sm:px-6">
      <Reveal>
        <header className="max-w-3xl py-12 sm:py-20">
          <p className="eyebrow">Philosophy & Worldview</p>
          <h1 className="display mt-4 text-[clamp(2.5rem,7vw,5rem)]">First principles.</h1>
          <p className="mt-6 text-[clamp(1.1rem,2vw,1.4rem)] leading-relaxed text-ink-2">{philosophy.intro}</p>
        </header>
      </Reveal>

      {philosophy.essays.map((e, i) => (
        <EssayBlock key={e.id} essay={e} n={i + 1} />
      ))}

      <section id="principles" className="scroll-mt-24 border-t border-hairline py-20 sm:py-28">
        <Reveal>
          <p className="eyebrow">{String(philosophy.essays.length + 1).padStart(2, '0')} · On living</p>
          <h2 className="display mt-3 text-[clamp(2.25rem,5vw,3.5rem)]">Core principles.</h2>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {philosophy.principles.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.05}>
              <div className="surface h-full rounded-[24px] p-7">
                <p className="text-[12px] tabular-nums text-ink-3">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-2 text-[20px] font-semibold tracking-tight">{p.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
                  <Txt>{p.body}</Txt>
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  )
}
