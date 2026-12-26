import { Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Loops } from '../components/Loops'
import { IndexTag, PlusRule } from '../components/Marks'
import { Fade, MaskText, Rule, SettlePlate } from '../components/Reveal'
import { SegmentImage } from '../components/SegmentImage'
import { Tag } from '../components/Tag'
import { type Book, contactUrl, type Domain, type Position, segment } from '../data'
import { philosophy } from '../data/philosophy'
import { pad, roman } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { bands, fill, SPECTRUM } from '../poster/palette'
import { PosterHero } from './PosterHero'

const { domains } = philosophy
/** The one count on the page: every position written so far. */
const TOTAL = domains.reduce((n, d) => n + d.entries.length, 0)
const date = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

/** Side head left, content right, as in the matrix. */
const SPLIT = 'grid lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16'

/** A numeral on a disc of its part's colour (ink on colour). */
function Disc({ i, label, className = '' }: { i: number; label: string; className?: string }) {
  return <span className={`wide flex shrink-0 items-center justify-center rounded-full tracking-normal text-vivid-ink ${fill(i)} ${className}`}>{label}</span>
}

/** One block of the page: `0n / Label` over a hairline, then a wide title. */
function Head({ n, label, title, children }: { n: number; label: string; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header>
      <div className="flex items-baseline justify-between gap-6">
        <IndexTag n={pad(n)}>{label}</IndexTag>
        {children}
      </div>
      <PlusRule className="mt-4" />
      <MaskText as="h2" className="wide mt-rhythm text-[clamp(2.4rem,5.4vw,5.2rem)]">
        {title}
      </MaskText>
    </header>
  )
}

/** The essay's last words are an invitation: "write to me" is a link. */
function Prose({ children }: { children: string }) {
  const [before, after] = children.split('write to me')
  if (after === undefined) return <p>{children}</p>
  return (
    <p>
      {before}
      <a href={contactUrl} className="underline decoration-vivid-red decoration-2 underline-offset-[0.25em] transition-colors duration-500 hover:text-accent">
        write to me
      </a>
      {after}
    </p>
  )
}

/** The reasoning, before the reference below it. Its first part opens it; the others follow with their heads beside them. */
function Essay({ n }: { n: number }) {
  const [first, ...parts] = philosophy.essay
  return (
    <article id="essay" className="scroll-mt-24 pb-rhythm-2">
      <div id={first.id} className="scroll-mt-24">
        <Head n={n} label="Essay" title={first.title} />
        <Fade delay={0.1} className="mt-rhythm max-w-[46ch] space-y-5 font-display text-[clamp(1.5rem,2.3vw,2.2rem)] leading-[1.25] font-medium tracking-[-0.03em] text-pretty">
          {first.body.map((t) => (
            <Prose key={t}>{t}</Prose>
          ))}
        </Fade>
      </div>
      {parts.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-head`} className={`${SPLIT} scroll-mt-28 gap-5 pt-rhythm-2`}>
          <h3 id={`${s.id}-head`} className="wide flex items-baseline gap-4 text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.02] text-balance lg:sticky lg:top-28 lg:self-start">
            <span aria-hidden className={`h-[0.42em] w-[0.42em] shrink-0 rounded-full ${SPECTRUM[i % SPECTRUM.length]}`} />
            {s.title}
          </h3>
          <Fade className="max-w-[58ch] space-y-[1.1em] text-[18px] leading-[1.7] text-pretty text-fg md:text-[20px]">
            {s.body.map((t) => (
              <Prose key={t}>{t}</Prose>
            ))}
          </Fade>
        </section>
      ))}
    </article>
  )
}

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six']

function Synthesis({ n }: { n: number }) {
  const cols = [
    { title: `${NUMBER[philosophy.axioms.length]} axioms`, items: philosophy.axioms },
    { title: `${NUMBER[philosophy.heresies.length]} heresies`, items: philosophy.heresies },
    { title: 'Current tension', items: [philosophy.currentTension] },
  ]
  return (
    <section id="synthesis" className="scroll-mt-24 pb-rhythm-2">
      <Head n={n} label="Compressed" title="Synthesis" />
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
                <li key={t} className="wide text-[clamp(1.2rem,1.5vw,1.45rem)] leading-tight">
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

/** Where the positions pull against each other, left in on purpose. */
function Tensions({ n }: { n: number }) {
  const { tensions } = philosophy
  // Rows of three, ending in one row of two or, so that no card is left alone, two of them.
  const pairs = [0, 4, 2][tensions.length % 3]
  const span = (i: number) => (i < tensions.length - pairs ? 'lg:col-span-2' : 'lg:col-span-3')
  return (
    <section id="tensions" className="scroll-mt-24 pb-rhythm-2 print:break-inside-avoid">
      <Head n={n} label="Contradictions" title="Where it pulls apart" />
      <Fade delay={0.1}>
        <p className="mt-8 max-w-2xl text-[17px] leading-[1.75] text-muted">The friction, not a sanitised bio.</p>
      </Fade>
      <ol className="mt-rhythm grid gap-3 md:grid-cols-2 lg:grid-cols-6">
        {tensions.map((t, i) => (
          <li key={t.title} className={`md:max-lg:last:odd:col-span-2 ${span(i)}`}>
            <Fade delay={i * 0.08} className={`flex h-full flex-col rounded-[1.75rem] p-7 text-vivid-ink md:rounded-[2rem] md:p-8 print:border print:border-line-2 ${fill(i)}`}>
              <span className="mono self-start rounded-full bg-vivid-ink px-2.5 py-1 text-[12px] text-vivid-paper">{pad(i + 1)}</span>
              <p className="wide mt-10 text-[clamp(1.5rem,2vw,1.9rem)] leading-[1.05]">{t.title}</p>
              <p className="mt-6 max-w-[56ch] border-t border-vivid-ink/25 pt-5 text-[15px] leading-relaxed">{t.body}</p>
            </Fade>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Row({ d, p }: { d: Domain; p: Position }) {
  return (
    <li className="grid gap-3 border-b border-line py-7 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-10">
      <h4 className="wide text-[clamp(1.15rem,1.35vw,1.35rem)] leading-tight">{p.topic}</h4>
      <div>
        <p className="max-w-[62ch] text-[17px] leading-[1.75] text-fg">{p.text}</p>
        {p.quote && <p className="serif mt-3 text-[22px] italic text-accent">“{p.quote}”</p>}
        {p.tags.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${d.title}: formal tags`}>
            {p.tags.map((t) => (
              <Tag key={t} name={t} meaning={philosophy.terms[t]} />
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

/** Case and the shape of an apostrophe do not matter: the page sets ’, a keyboard types '. */
const fold = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'")
const haystack = (d: Domain, p: Position) => fold([d.title, p.topic, ...p.tags, p.text ?? '', p.quote ?? ''].join(' '))

/** Every position by domain, searchable and filterable by domain. */
function Matrix({ n }: { n: number }) {
  const [q, setQ] = useState('')
  const [dom, setDom] = useState<string | null>(null)
  const shown = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean)
    return domains
      .map((d, i) => ({ d, i, entries: d.entries.filter((p) => words.every((w) => haystack(d, p).includes(w))) }))
      .filter((g) => (!dom || g.d.id === dom) && g.entries.length)
  }, [q, dom])
  const count = shown.reduce((sum, g) => sum + g.entries.length, 0)

  return (
    <section id="matrix" className="scroll-mt-24 pb-rhythm-2">
      <Head n={n} label="By domain" title="The matrix">
        <span className="mono text-right text-[12px] text-faint uppercase" aria-live="polite">
          {count < TOTAL ? `${count} of ${TOTAL}` : TOTAL} positions · {shown.length} {shown.length === 1 ? 'domain' : 'domains'}
        </span>
      </Head>

      <div className="mt-rhythm flex flex-col gap-4 print:hidden">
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
              <button key={d.id ?? 'all'} type="button" aria-pressed={on} onClick={() => setDom(d.id)} className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-[12px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${on ? 'border-fg bg-fg text-canvas' : 'border-line-2 text-muted hover:text-fg'}`}>
                {d.id && <span aria-hidden className={`h-2 w-2 rounded-full ${fill(i - 1)}`} />}
                {d.title.split(/,| &/)[0]}
              </button>
            )
          })}
        </div>
        <p className="text-[13px] text-muted">
          <span className="hidden [@media(hover:hover)]:inline">Hover over a tag</span>
          <span className="[@media(hover:hover)]:hidden">Tap a tag</span> for what it means in plain English.
        </p>
      </div>

      <div className="mt-rhythm">
        {shown.map(({ d, i, entries }) => (
          <div key={d.id} id={`wv-${d.id}`} className={`${SPLIT} scroll-mt-24 gap-6 border-t border-line-2 pt-8 pb-rhythm`}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <Disc i={i} label={String(i + 1)} className="h-11 w-11 text-[15px]" />
              <h3 className="wide mt-5 text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.02]">{d.title}</h3>
            </div>
            <ul className="border-t border-line lg:border-t-0">
              {entries.map((p) => (
                <Row key={p.topic} d={d} p={p} />
              ))}
            </ul>
          </div>
        ))}
        {!shown.length && (
          <p className="border-t border-line-2 py-12 text-[15px] text-muted">
            Nothing matches.{' '}
            <button type="button" onClick={() => (setQ(''), setDom(null))} className="text-fg underline underline-offset-4">
              Show everything
            </button>
          </p>
        )}
      </div>
    </section>
  )
}

function Shelf({ title, books, read = false }: { title: string; books: Book[]; read?: boolean }) {
  return (
    <div className={`${SPLIT} gap-4 border-t border-line-2 pt-8 pb-rhythm last:pb-0 print:break-inside-avoid`}>
      <h3 className="wide text-[clamp(1.6rem,2.4vw,2.4rem)] leading-[1.02]">{title}</h3>
      <ol className="lg:-mt-6">
        {books.map((b, i) => (
          <li key={b.work} className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-5 border-b border-line py-6">
            {/* A full dot for a book read, a ring for one still to read. */}
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${read ? SPECTRUM[i % SPECTRUM.length] : 'border-2 border-fg'}`} />
            <span>
              <cite className="wide block text-[clamp(1.2rem,1.8vw,1.7rem)] leading-tight not-italic">{b.work}</cite>
              <span className="mt-1 block text-[13px] text-muted">{b.author}</span>
              {b.note && <span className="mt-3 block max-w-[56ch] text-[15px] leading-relaxed text-fg">{b.note}</span>}
            </span>
            <span className="mono text-[12px] text-faint">{b.year}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Reading({ n }: { n: number }) {
  return (
    <section id="reading" className="scroll-mt-24 pb-rhythm-2">
      <Head n={n} label="Books" title="Reading" />
      <div className="mt-rhythm">
        <Shelf title="Read" books={philosophy.reading.read} read />
        <Shelf title="Next" books={philosophy.reading.next} />
      </div>
    </section>
  )
}

/** The log: what changed, and the argument that did it. */
function Changes({ n }: { n: number }) {
  if (!philosophy.changes.length) return null
  return (
    <section id="changed-my-mind" className="scroll-mt-24">
      <Head n={n} label="Log" title="Changed my mind" />
      <ol className="mt-rhythm border-t border-line-2">
        {philosophy.changes.map((c) => (
          <li key={c.before} className={`${SPLIT} gap-6 border-b border-line py-8`}>
            <time dateTime={c.date} className="mono text-[13px] text-muted lg:pt-1">
              {date(c.date)}
            </time>
            <dl className="grid gap-6 md:grid-cols-3 md:gap-8">
              {[
                ['Before', c.before, 'text-muted'],
                ['Now', c.now, 'text-fg'],
                ['What did it', c.why, 'text-fg'],
              ].map(([t, v, tone]) => (
                <div key={t}>
                  <dt className="label">{t}</dt>
                  <dd className={`mt-3 text-[17px] leading-[1.6] text-pretty ${tone}`}>{v}</dd>
                </div>
              ))}
            </dl>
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
      <div className="mx-auto max-w-[1600px] px-5 pt-24 pb-20 md:px-10 md:pt-32 print:py-0">
        <header className="pb-rhythm-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <p className="label">
              <span className="text-accent">Worldview</span> — Architecture of a mind, mapped
            </p>
            <p className="text-[13px] text-muted">
              Last updated <time dateTime={philosophy.updated}>{date(philosophy.updated)}</time>
            </p>
          </div>
          <Rule className="mt-5" />
          <div ref={headRef} className="relative isolate mt-14 grid grid-cols-[minmax(0,1fr)] items-end gap-10 md:grid-cols-[minmax(0,1fr)_34%] lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16">
            <Loops target={headRef} seed={3} bands={bands(0)} />
            <div className="relative z-10">
              <h2 className="wide text-[clamp(2.7rem,8vw,7.5rem)] leading-[0.92]">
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
            <SettlePlate className="relative z-10 aspect-[4/5] rounded-[1.75rem] md:rounded-[2rem] print:hidden">
              <SegmentImage s={segment('worldview')} />
            </SettlePlate>
          </div>
        </header>
        {/* The reasoning first, then the reference (the owner's order). */}
        <Essay n={1} />
        <Synthesis n={2} />
        <Tensions n={3} />
        <Matrix n={4} />
        <Reading n={5} />
        <Changes n={6} />
      </div>
    </>
  )
}
