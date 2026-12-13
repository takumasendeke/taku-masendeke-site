import { Fade, MaskText, Rule } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { philosophy, type Essay } from '../data'
import { roman } from '../lib/motion'
import { renderWikiText } from '../lib/wikiText'

const linkify = (p: string) => (p.includes('TODO') ? <Txt>{p}</Txt> : renderWikiText(p.replace(/\bDavid Benatar\b/, '[[benatar|David Benatar]]')))

function EssayChapter({ e, n }: { e: Essay; n: number }) {
  return (
    <article id={e.id} className="scroll-mt-24 border-t border-hairline py-24 md:py-36">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <header className="lg:sticky lg:top-28 lg:self-start">
          <p className="label">
            <span className="mono mr-4 text-gold">{roman(n)}</span>
            {e.kicker}
          </p>
          <MaskText as="h2" className="serif mt-8 text-[clamp(3rem,6vw,5.5rem)]">
            {e.title}
          </MaskText>
          <Fade delay={0.15}>
            <p className="serif mt-10 border-l border-gold/60 pl-6 text-[clamp(1.4rem,2.2vw,1.9rem)] italic leading-snug text-steel">{e.thesis}</p>
          </Fade>
        </header>
        <div>
          {e.sections.map((s, i) => (
            <Fade key={s.heading} className="mb-16">
              <div className="flex items-baseline gap-4">
                <span className="mono text-[11px] text-rhodium-2">
                  {roman(n)}.{i + 1}
                </span>
                <h3 className="text-[13px] font-medium tracking-[0.2em] uppercase text-ivory">{s.heading}</h3>
              </div>
              <Rule className="mt-4" />
              {s.body.map((p, k) => (
                <p key={k} className="mt-6 text-[17px] leading-[1.9] text-rhodium">
                  {linkify(p)}
                </p>
              ))}
            </Fade>
          ))}
          {e.references && (
            <Fade>
              <p className="label mb-4">Further reading</p>
              <ol className="border-t border-hairline">
                {e.references.map((r) => (
                  <li key={r.work} className="grid grid-cols-[1fr_auto] gap-4 border-b border-hairline py-4 text-[14px]">
                    <span>
                      <span className="serif text-[20px] italic text-ivory">{r.work}</span>
                      <span className="block text-[12px] text-rhodium">{r.author}</span>
                    </span>
                    <span className="mono text-[11px] text-rhodium-2">{r.year}</span>
                  </li>
                ))}
              </ol>
            </Fade>
          )}
        </div>
      </div>
    </article>
  )
}

export function Worldview() {
  const n = philosophy.essays.length + 1
  return (
    <div className="mx-auto max-w-[1600px] px-5 pt-40 pb-20 md:px-10">
      <header className="pb-24 md:pb-36">
        <p className="label">
          <span className="text-gold">Worldview</span> — A deliberate chapter
        </p>
        <Rule className="mt-5" />
        <h1 className="serif mt-14 text-[clamp(4rem,12vw,11rem)] leading-[0.9]">
          <MaskText>First</MaskText>
          <MaskText delay={0.12}>
            <span className="italic text-steel">principles.</span>
          </MaskText>
        </h1>
        <Fade delay={0.3}>
          <p className="mt-12 max-w-2xl text-[18px] leading-[1.8] text-rhodium">{philosophy.intro}</p>
        </Fade>
        <ol className="mt-16 grid border-t border-hairline sm:grid-cols-3">
          {[...philosophy.essays.map((e) => [e.id, e.title]), ['principles', philosophy.principlesTitle]].map(([id, t], i) => (
            <li key={id} className="border-b border-hairline sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0">
              <a href={`#/worldview/${id}`} className="group block py-6">
                <span className="mono text-[11px] text-gold">{roman(i + 1)}</span>
                <span className="serif mt-2 block text-[26px] transition-colors duration-500 group-hover:text-steel">{t}</span>
              </a>
            </li>
          ))}
        </ol>
      </header>

      {philosophy.essays.map((e, i) => (
        <EssayChapter key={e.id} e={e} n={i + 1} />
      ))}

      <section id="principles" className="scroll-mt-24 border-t border-hairline py-24 md:py-36">
        <p className="label">
          <span className="mono mr-4 text-gold">{roman(n)}</span>On living
        </p>
        <MaskText as="h2" className="serif mt-8 text-[clamp(3rem,6vw,5.5rem)]">
          {philosophy.principlesTitle}
        </MaskText>
        <ol className="mt-16 grid border-t border-hairline md:grid-cols-2">
          {philosophy.principles.map((p, i) => (
            <Fade key={p.title} delay={i * 0.06} className="border-b border-hairline py-10 md:odd:border-r md:odd:pr-12 md:even:pl-12">
              <span className="mono text-[11px] text-gold">
                {roman(n)}.{i + 1}
              </span>
              <h3 className="serif mt-3 text-[36px]">{p.title}</h3>
              <p className="mt-4 max-w-lg text-[15px] leading-[1.85] text-rhodium">
                <Txt>{p.body}</Txt>
              </p>
            </Fade>
          ))}
        </ol>
      </section>
    </div>
  )
}
