import { useRef } from 'react'
import { Loops } from '../components/Loops'
import { Fade, MaskText, Rule, SettlePlate } from '../components/Reveal'
import { SegmentImage } from '../components/SegmentImage'
import { Txt } from '../components/Txt'
import { philosophy, type Essay, segment } from '../data'
import { roman } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { bands, fill } from '../poster/palette'
import { renderWikiText } from '../lib/wikiText'
import { PosterHero } from './PosterHero'

const linkify = (p: string) => (p.includes('TODO') ? <Txt>{p}</Txt> : renderWikiText(p.replace(/\bDavid Benatar\b/, '[[benatar|David Benatar]]')))

/** A part's numeral on a disc of its colour (ink on colour). */
function Disc({ n, label, className = '' }: { n: number; label: string; className?: string }) {
  return <span className={`wide flex shrink-0 items-center justify-center rounded-full tracking-normal text-vivid-ink ${fill(n - 1)} ${className}`}>{label}</span>
}

function EssayChapter({ e, n }: { e: Essay; n: number }) {
  return (
    <article id={e.id} className="scroll-mt-24 border-t border-line py-24 md:py-36">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <header className="lg:sticky lg:top-28 lg:self-start">
          <p className="label flex items-center gap-4">
            <Disc n={n} label={roman(n)} className="h-11 w-11 text-[14px] md:h-12 md:w-12 md:text-[15px]" />
            {e.kicker}
          </p>
          <MaskText as="h2" className="wide mt-8 text-[clamp(2.4rem,4.6vw,4.4rem)]">
            {e.title}
          </MaskText>
          <Fade delay={0.15}>
            <p className="serif relative mt-10 pl-7 text-[clamp(1.4rem,2.2vw,1.9rem)] italic leading-snug text-fg">
              <span aria-hidden className={`absolute inset-y-1 left-0 w-[5px] rounded-full ${fill(n - 1)}`} />
              {e.thesis}
            </p>
          </Fade>
        </header>
        <div>
          {e.sections.map((s, i) => (
            <Fade key={s.heading} className="mb-16">
              <div className="flex items-baseline gap-4">
                <span className="mono text-[11px] text-accent">
                  {roman(n)}.{i + 1}
                </span>
                <h3 className="text-[13px] font-medium tracking-[0.2em] uppercase text-fg">{s.heading}</h3>
              </div>
              <Rule className="mt-4" />
              {s.body.map((p, k) => (
                <p key={k} className="mt-6 text-[17px] leading-[1.9] text-muted">
                  {linkify(p)}
                </p>
              ))}
            </Fade>
          ))}
          {e.references && (
            <Fade>
              <p className="label mb-4">Further reading</p>
              <ol className="border-t border-line">
                {e.references.map((r) => (
                  <li key={r.work} className="grid grid-cols-[1fr_auto] gap-4 border-b border-line py-4 text-[14px]">
                    <span>
                      <span className="wide text-[17px] text-fg">{r.work}</span>
                      <span className="block text-[12px] text-muted">{r.author}</span>
                    </span>
                    <span className="mono text-[11px] text-faint">{r.year}</span>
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

export function Worldview({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const n = philosophy.essays.length + 1
  const headRef = useRef<HTMLDivElement>(null)
  return (
    <>
      {/* The landing: the side profile as a psychedelic poster. */}
      <PosterHero onNavigate={onNavigate} />
      <div className="mx-auto max-w-[1600px] px-5 pt-24 pb-20 md:px-10 md:pt-32">
      <header className="pb-24 md:pb-36">
        <p className="label">
          <span className="text-accent">Worldview</span> — A deliberate chapter
        </p>
        <Rule className="mt-5" />
        <div ref={headRef} className="relative isolate mt-14 grid grid-cols-[minmax(0,1fr)] items-end gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16">
          <Loops target={headRef} seed={3} bands={bands(0)} />
          <div className="relative z-10">
            <h2 className="wide text-[clamp(3rem,8vw,7.5rem)] leading-[0.92]">
              <MaskText>First</MaskText>
              <MaskText delay={0.12}>
                principles<span className="text-vivid-red">.</span>
              </MaskText>
            </h2>
            <Fade delay={0.3}>
              {/* Ink, not muted: the colour bands of the loop pass behind it. */}
              <p className="mt-12 max-w-2xl text-[18px] leading-[1.8] text-fg">{philosophy.intro}</p>
            </Fade>
          </div>
          <SettlePlate className="relative z-10 aspect-[4/5] rounded-[1.75rem] md:rounded-[2rem]">
            <SegmentImage s={segment('worldview')} />
          </SettlePlate>
        </div>
        <ol className="mt-16 grid border-t border-line sm:grid-cols-3">
          {[...philosophy.essays.map((e) => [e.id, e.title]), ['principles', philosophy.principlesTitle]].map(([id, t], i) => (
            <li key={id} className="border-b border-line sm:border-b-0 sm:border-r sm:px-6 sm:first:pl-0 sm:last:border-r-0">
              <a href={`#/worldview/${id}`} className="group flex items-center gap-4 py-6">
                <Disc n={i + 1} label={roman(i + 1)} className="h-10 w-10 text-[13px]" />
                <span className="wide block text-[clamp(1.25rem,1.6vw,1.6rem)] leading-tight transition-colors duration-500 group-hover:text-fg-soft">{t}</span>
              </a>
            </li>
          ))}
        </ol>
      </header>

      {philosophy.essays.map((e, i) => (
        <EssayChapter key={e.id} e={e} n={i + 1} />
      ))}

      <section id="principles" className="scroll-mt-24 border-t border-line py-24 md:py-36">
        <p className="label flex items-center gap-4">
          <Disc n={n} label={roman(n)} className="h-11 w-11 text-[14px] md:h-12 md:w-12 md:text-[15px]" />
          On living
        </p>
        <MaskText as="h2" className="wide mt-8 text-[clamp(2.4rem,4.6vw,4.4rem)]">
          {philosophy.principlesTitle}
        </MaskText>
        <ol className="mt-16 grid border-t border-line md:grid-cols-2">
          {philosophy.principles.map((p, i) => (
            <Fade key={p.title} delay={i * 0.06} className="border-b border-line py-10 md:odd:border-r md:odd:pr-12 md:even:pl-12">
              <span className="flex items-center gap-3">
                <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${fill(i)}`} />
                <span className="mono text-[11px] text-accent">
                  {roman(n)}.{i + 1}
                </span>
              </span>
              <h3 className="wide mt-3 text-[clamp(1.6rem,2.2vw,2.1rem)]">{p.title}</h3>
              <p className="mt-4 max-w-lg text-[15px] leading-[1.85] text-muted">
                <Txt>{p.body}</Txt>
              </p>
            </Fade>
          ))}
        </ol>
      </section>
      </div>
    </>
  )
}
