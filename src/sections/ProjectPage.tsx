import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Loops } from '../components/Loops'
import { BleedRule, IndexTag, PlusRule } from '../components/Marks'
import { Photo } from '../components/Photo'
import { ProjectArt } from '../components/ProjectArt'
import { Fade, MaskText, SettlePlate } from '../components/Reveal'
import { pill, Roll } from '../components/Roll'
import { projects, type Project } from '../data'
import { mediaSrc } from '../lib/media'
import { pad } from '../lib/motion'
import { follow, hrefOf, type Mode } from '../lib/useHashRoute'

/**
 * One part of the page: its name large on the left, staying in view while the copy on the right runs
 * past. A long part takes the site's loop (`loop`, its shade) down the open column under its name.
 */
function Part({ label, title, loop, children }: { label: string; title: string; loop?: number; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  return (
    <section ref={ref} className="relative isolate mt-rhythm-2 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
      {loop !== undefined && <Loops target={ref} variant="skills" tone={loop} />}
      <div className="relative z-10 lg:sticky lg:top-28 lg:self-start">
        <p className="label">{label}</p>
        <MaskText as="h2" className="serif mt-5 text-[clamp(2.5rem,4.6vw,4.25rem)]">
          {title}
        </MaskText>
      </div>
      <div data-loop-avoid className="relative z-10">
        {children}
      </div>
    </section>
  )
}

/** The data writes a subscript as Z_in; the page sets it. */
const formula = (s: string) => s.split(/_([A-Za-z]+)/).map((t, i) => (i % 2 ? <sub key={i} className="text-[12px]">{t}</sub> : t))

function Specs({ p }: { p: Project }) {
  return (
    <dl className="border-t border-line">
      {[...p.specs, { label: 'Year', value: p.year }].map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-6 border-b border-line py-4">
          <dt className="label">{r.label}</dt>
          <dd className="text-[15px] text-fg">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Figures and screenshots on white (their own ground), whole; each opens at full size in a new tab. */
function Figures({ p }: { p: Project }) {
  if (!p.shots?.length) return null
  return (
    <section className="mt-rhythm-2">
      <p className="label">Results</p>
      <MaskText as="h2" className="serif mt-5 text-[clamp(2.5rem,4.6vw,4.25rem)]">
        Figures
      </MaskText>
      <ol className="mt-rhythm grid gap-x-6 gap-y-12 md:grid-cols-2 print:grid-cols-2 print:gap-y-rhythm">
        {p.shots.map((s, i) => (
          <li key={s.src}>
            <figure>
              <a href={mediaSrc(s.src)} target="_blank" rel="noopener" data-cursor="View" className="block aspect-[16/10] overflow-hidden rounded-[1.75rem] bg-white print:border print:border-line-2">
                <Photo path={s.src} alt={s.caption} className="h-full w-full object-contain p-5" />
              </a>
              <figcaption className="mt-4 flex gap-4 text-[14px] leading-relaxed text-muted">
                <span className="mono shrink-0 text-accent">Fig. {i + 1}</span> {s.caption}
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The method: its stages as a chain, then step by step, each with the relation it rests on. */
function How({ p }: { p: Project }) {
  return (
    <>
      <ol className="flex flex-wrap items-stretch gap-y-2" aria-label="Block diagram">
        {p.blocks.map((b, i) => (
          <li key={b} className="flex items-center">
            <span className="rounded-xl bg-surface px-4 py-3 ring-1 ring-line-2">
              <span className="mono block text-[12px] text-accent">{pad(i + 1)}</span>
              <span className="mono block text-[14px] text-fg">{formula(b)}</span>
            </span>
            {i < p.blocks.length - 1 && <span className="h-px w-4 bg-line-2" aria-hidden />}
          </li>
        ))}
      </ol>
      <ol className="mt-10 border-t border-line">
        {p.how.map((h, i) => (
          <li key={h.title}>
            <Fade className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 border-b border-line py-8 md:grid-cols-[4rem_minmax(0,1fr)]">
              <span className="mono pt-1 text-[13px] text-accent">{pad(i + 1)}</span>
              <div className="min-w-0">
                <h3 className="text-[19px] leading-snug text-fg">{h.title}</h3>
                <p className="mt-3 max-w-[62ch] text-[15px] leading-[1.8] text-muted">{h.body}</p>
                {h.math && <p className="mono mt-5 rounded-xl bg-surface px-5 py-4 text-[14px] leading-relaxed text-fg">{formula(h.math)}</p>}
              </div>
            </Fade>
          </li>
        ))}
      </ol>
    </>
  )
}

/**
 * An RF project's own page (/projects/<id>/, a lazy chunk), on the Engineer side: what it is, its
 * parameters, the figures, how it works step by step, and the way on to the next one. The top of
 * it is also the picture a shared link shows (scripts/capture-og.cjs).
 */
export function ProjectPage({ project: p, onNavigate }: { project: Project; onNavigate: (m: Mode, anchor?: string) => void }) {
  const list = projects.projects
  const i = list.indexOf(p)
  const next = list[(i + 1) % list.length]
  return (
    <article className="pt-24 md:pt-28 print:pt-0">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <header>
          <div className="flex items-center justify-between gap-6">
            <IndexTag n={pad(i + 1)}>RF project</IndexTag>
            <a href={hrefOf('engineer', 'monograph')} onClick={follow(() => onNavigate('engineer', 'monograph'))} className={`${pill()} print:hidden`}>
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> <Roll>All projects</Roll>
            </a>
          </div>
          <PlusRule className="mt-4" />
          <div className="mt-rhythm grid grid-cols-[minmax(0,1fr)] items-end gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div>
              <h1 className="serif text-[clamp(2.9rem,6.2vw,6.25rem)]">
                {/* Word by word, so "Yagi–Uda" never breaks after its dash. */}
                {p.title.split(' ').map((w, k) => (
                  <span key={k}>
                    {k > 0 && ' '}
                    <span className="whitespace-nowrap">{w}</span>
                  </span>
                ))}
              </h1>
              <p className="mt-8 max-w-[52ch] text-[17px] leading-[1.75] text-muted">{p.summary}</p>
              <ul className="mt-8 flex flex-wrap gap-2">
                {p.stack.map((t) => (
                  <li key={t} className="rounded-full border border-fg bg-fg px-4 py-1.5 text-[13px] text-canvas print:bg-transparent print:text-fg">
                    {t}
                  </li>
                ))}
                {p.tags
                  .filter((t) => !p.stack.some((s) => s.includes(t)))
                  .map((t) => (
                    <li key={t} className="rounded-full border border-line-2 bg-canvas px-4 py-1.5 text-[13px] text-fg">
                      {t}
                    </li>
                  ))}
              </ul>
            </div>
            <SettlePlate className="aspect-[4/3] rounded-[1.75rem] md:rounded-[2rem] print:hidden">
              {p.cover ? <Photo path={p.cover} alt="" loading="eager" className="h-full w-full object-cover" /> : <ProjectArt category={p.category} art={p.art} seed={i + 1} />}
            </SettlePlate>
          </div>
        </header>

        <Part label="Parameters" title="At a glance">
          <Specs p={p} />
        </Part>
        <Figures p={p} />
        <Part label="Method" title="How it works" loop={i / list.length}>
          <How p={p} />
        </Part>
        {(p.description || p.github) && (
          <Part label="Summary" title="In short">
            {p.description && <p className="max-w-[56ch] text-[clamp(1.1rem,1.45vw,1.4rem)] leading-[1.6] text-fg print:text-[15px]">{p.description}</p>}
            {p.github && (
              <a href={p.github} target="_blank" rel="noreferrer" className={`${pill(true)} mt-10`}>
                <Roll>View repository</Roll> <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.25} />
              </a>
            )}
          </Part>
        )}
      </div>

      <nav aria-label="Next project" className="mt-rhythm-2 print:hidden">
        <BleedRule />
        <a href={hrefOf('engineer', `project-${next.id}`)} onClick={follow(() => onNavigate('engineer', `project-${next.id}`))} data-cursor="Next" className="group mx-auto flex max-w-[1600px] items-end justify-between gap-8 px-5 py-rhythm-2 md:px-10">
          <span>
            <span className="label block">Next project</span>
            <span className="serif mt-5 block text-[clamp(2.25rem,5.5vw,5rem)] transition-colors duration-500 group-hover:text-accent">{next.title}</span>
          </span>
          <span className="mb-2 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line-2 transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
            <ArrowUpRight className="h-5 w-5 transition-transform duration-500 group-hover:rotate-45" strokeWidth={1.5} />
          </span>
        </a>
      </nav>
    </article>
  )
}
