import { Search, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { Loops } from '../components/Loops'
import { IndexTag, PlusRule } from '../components/Marks'
import { Fade, MaskText, Rule, SettlePlate } from '../components/Reveal'
import { SegmentImage } from '../components/SegmentImage'
import { type Domain, philosophy, type Position, segment } from '../data'
import { lux, pad, roman } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { renderWikiText } from '../lib/wikiText'
import { bands, fill, SPECTRUM } from '../poster/palette'
import { PosterHero } from './PosterHero'

const { domains } = philosophy
const plain = (t = '') => t.replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1')
const haystack = (d: Domain, p: Position) => [d.title, p.topic, ...p.tags, plain(p.text), p.quote ?? ''].join(' ').toLowerCase()
const answered = domains.reduce((n, d) => n + d.entries.filter((p) => !p.open).length, 0)

/** A numeral on a disc of its part's colour (ink on colour). */
function Disc({ i, label, className = '' }: { i: number; label: string; className?: string }) {
  return <span className={`wide flex shrink-0 items-center justify-center rounded-full tracking-normal text-vivid-ink ${fill(i)} ${className}`}>{label}</span>
}

/** One block of the page: `0n / Label` over a hairline, then a wide title. */
function Head({ n, label, title, children }: { n: number; label: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-6">
        <IndexTag n={pad(n)}>{label}</IndexTag>
        {children}
      </div>
      <PlusRule className="mt-4" />
      <MaskText as="h2" className="wide mt-rhythm text-[clamp(2.4rem,5.4vw,5.2rem)]">
        {title}
      </MaskText>
    </>
  )
}

function Synthesis() {
  const cols = [
    { title: 'Three axioms', items: philosophy.axioms },
    { title: 'Three heresies', items: philosophy.heresies },
    { title: 'Current tension', items: [philosophy.currentTension] },
  ]
  return (
    <section id="synthesis" className="scroll-mt-24 pb-rhythm-2">
      <Head n={1} label="Compressed" title="Synthesis" />
      <Fade delay={0.1}>
        <p className="serif mt-rhythm max-w-[30ch] text-[clamp(1.8rem,3.4vw,3.2rem)] leading-[1.08]">{philosophy.thesis}</p>
      </Fade>
      <div className="mt-rhythm-2 grid gap-3 md:grid-cols-3">
        {cols.map((c, i) => (
          <Fade key={c.title} delay={i * 0.08} className="flex flex-col rounded-[1.75rem] border border-line-2 p-7 md:rounded-[2rem] md:p-8">
            <p className="label flex items-center gap-3 !text-fg">
              <Disc i={i} label={roman(i + 1)} className="h-9 w-9 text-[12px]" />
              {c.title}
            </p>
            <ol className="mt-8 space-y-4">
              {c.items.map((t) => (
                <li key={t} className={c.items.length > 1 ? 'wide text-[clamp(1.2rem,1.5vw,1.45rem)] leading-tight' : 'text-[17px] leading-relaxed text-fg'}>
                  {t}
                </li>
              ))}
            </ol>
          </Fade>
        ))}
      </div>
    </section>
  )
}

function Row({ d, p, onTag, tag }: { d: Domain; p: Position; onTag: (t: string) => void; tag: string | null }) {
  return (
    <li className="grid gap-3 border-b border-line py-7 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10">
      <h4 className={`wide text-[clamp(1.15rem,1.35vw,1.35rem)] leading-tight ${p.open ? 'text-faint' : ''}`}>{p.topic}</h4>
      <div>
        {p.open ? (
          <p className="flex items-center gap-3 text-[15px] text-faint">
            <span className="rounded-full border border-line-2 px-2.5 py-0.5 text-[10px] font-medium tracking-[0.14em] uppercase">Open</span>
            Not answered yet.
          </p>
        ) : (
          <>
            <p className="max-w-[62ch] text-[17px] leading-[1.75] text-fg">{renderWikiText(p.text ?? '')}</p>
            {p.quote && <p className="serif mt-3 text-[22px] italic text-accent">“{p.quote}”</p>}
          </>
        )}
        {p.tags.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${d.title}: formal tags`}>
            {p.tags.map((t) => (
              <li key={t}>
                <button
                  type="button"
                  onClick={() => onTag(t)}
                  aria-pressed={tag === t}
                  className={`rounded-full border px-3 py-1 text-[11px] transition-colors duration-500 ${tag === t ? 'border-fg bg-fg text-canvas' : 'border-line-2 text-muted hover:border-fg hover:text-fg'}`}
                >
                  {t}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

/** Every position by domain, searchable and filterable by domain and by formal tag. */
function Matrix() {
  const [q, setQ] = useState('')
  const [dom, setDom] = useState<string | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return domains
      .map((d, i) => ({ d, i, entries: d.entries.filter((p) => (!tag || p.tags.includes(tag)) && words.every((w) => haystack(d, p).includes(w))) }))
      .filter((g) => (!dom || g.d.id === dom) && g.entries.length)
  }, [q, dom, tag])
  const count = shown.reduce((n, g) => n + g.entries.length, 0)
  const pickTag = (t: string) => setTag((cur) => (cur === t ? null : t))

  return (
    <section id="matrix" className="scroll-mt-24 pb-rhythm-2">
      <Head n={2} label="By domain" title="The matrix">
        <span className="mono text-[11px] text-faint">
          {answered} POSITIONS · {domains.length} DOMAINS
        </span>
      </Head>

      <div className="mt-rhythm flex flex-col gap-4">
        <label className="flex h-12 max-w-xl items-center gap-3 rounded-full border border-line-2 bg-canvas px-5 transition-colors duration-500 focus-within:border-fg">
          <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden />
          <span className="sr-only">Search the positions</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: luck, rights, AI, meat…" className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-faint" />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="Clear the search" className="text-muted hover:text-fg">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Domains">
          {[{ id: null, title: 'All' }, ...domains].map((d, i) => {
            const on = dom === d.id
            return (
              <button key={d.id ?? 'all'} type="button" aria-pressed={on} onClick={() => setDom(d.id)} className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${on ? 'border-fg bg-fg text-canvas' : 'border-line-2 text-muted hover:text-fg'}`}>
                {d.id && <span aria-hidden className={`h-2 w-2 rounded-full ${fill(i - 1)}`} />}
                {d.title.split(/,| &/)[0]}
              </button>
            )
          })}
        </div>
        <AnimatePresence>
          {tag && (
            <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.5)} className="flex items-center gap-3 text-[13px] text-muted">
              Tagged
              <button type="button" onClick={() => setTag(null)} className="flex items-center gap-2 rounded-full bg-fg px-3 py-1 text-[11px] text-canvas">
                {tag} <X className="h-3 w-3" strokeWidth={2} aria-label="Remove the tag filter" />
              </button>
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <p className="sr-only" aria-live="polite">
        {count} positions shown
      </p>
      <div className="mt-rhythm">
        {shown.map(({ d, i, entries }) => (
          <div key={d.id} id={`wv-${d.id}`} className="grid scroll-mt-24 gap-6 border-t border-line-2 pt-8 pb-rhythm lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Disc i={i} label={String(i + 1)} className="h-11 w-11 text-[15px]" />
              <h3 className="wide mt-5 text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.02]">{d.title}</h3>
            </div>
            <ul className="border-t border-line lg:border-t-0">
              {entries.map((p) => (
                <Row key={p.topic} d={d} p={p} onTag={pickTag} tag={tag} />
              ))}
            </ul>
          </div>
        ))}
        {!shown.length && (
          <p className="border-t border-line-2 py-12 text-[15px] text-muted">
            Nothing matches.{' '}
            <button type="button" onClick={() => (setQ(''), setDom(null), setTag(null))} className="text-fg underline underline-offset-4">
              Show everything
            </button>
          </p>
        )}
      </div>
    </section>
  )
}

/** Where the positions pull against each other, left in on purpose. */
function Tensions() {
  return (
    <section id="tensions" className="scroll-mt-24 pb-rhythm-2">
      <Head n={3} label="Contradictions" title="Where it pulls apart" />
      <Fade delay={0.1}>
        <p className="mt-8 max-w-2xl text-[17px] leading-[1.75] text-muted">The friction, not a sanitised bio.</p>
      </Fade>
      <ol className="mt-rhythm grid gap-3 md:grid-cols-3">
        {philosophy.tensions.map((t, i) => (
          <li key={t.title}>
            <Fade delay={i * 0.08} className={`flex h-full flex-col rounded-[1.75rem] p-7 text-vivid-ink md:rounded-[2rem] md:p-8 ${fill(i)}`}>
              <span className="mono self-start rounded-full bg-vivid-ink px-2.5 py-1 text-[10px] text-vivid-paper">{pad(i + 1)}</span>
              <p className="wide mt-10 text-[clamp(1.5rem,2vw,1.9rem)] leading-[1.05]">{t.title}</p>
              <p className="mt-6 border-t border-vivid-ink/25 pt-5 text-[15px] leading-relaxed">{t.body}</p>
            </Fade>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Reading() {
  return (
    <section id="reading" className="scroll-mt-24">
      <Head n={4} label="Books" title="Reading" />
      <ol className="mt-rhythm border-t border-line">
        {philosophy.reading.map((r, i) => (
          <li key={r.work} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-5 border-b border-line py-6">
            <span aria-hidden className={`h-2.5 w-2.5 self-center rounded-full ${SPECTRUM[i % SPECTRUM.length]}`} />
            <span>
              <span className="wide block text-[clamp(1.2rem,1.8vw,1.7rem)] leading-tight">{r.work}</span>
              <span className="mt-1 block text-[13px] text-muted">{r.author}</span>
            </span>
            <span className="mono text-[11px] text-faint">{r.year}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Worldview({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const headRef = useRef<HTMLDivElement>(null)
  return (
    <>
      {/* The landing: the side profile as a psychedelic poster. */}
      <PosterHero onNavigate={onNavigate} />
      <div className="mx-auto max-w-[1600px] px-5 pt-24 pb-20 md:px-10 md:pt-32">
        <header className="pb-rhythm-2">
          <p className="label">
            <span className="text-accent">Worldview</span> — Architecture of a mind, mapped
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
        </header>
        <Synthesis />
        <Matrix />
        <Tensions />
        <Reading />
      </div>
    </>
  )
}
