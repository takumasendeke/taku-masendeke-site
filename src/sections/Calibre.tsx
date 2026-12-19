import { ArrowUpRight, Download, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CalibreDial, useHygieneDemo } from '../components/CalibreDial'
import { Overlay } from '../components/Overlay'
import { mediaSrc } from '../components/Plate'
import { Fade, MaskText, Rule, SectionHead } from '../components/Reveal'
import { ProjectArt } from '../components/ProjectArt'
import { pill, Roll } from '../components/Roll'
import { Txt } from '../components/Txt'
import { isTodo, profile, projects, type InfoboxRow, type Project, type ProjectCategory } from '../data'
import { lux, pad } from '../lib/motion'

function SpecTable({ rows, className = '' }: { rows: InfoboxRow[]; className?: string }) {
  return (
    <dl className={`border-t border-line ${className}`}>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 border-b border-line py-3.5 text-[13px]">
          <dt className="label !text-[10px] self-center">{r.label}</dt>
          <dd className="text-fg">
            <Txt>{r.value}</Txt>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function BlockDiagram({ blocks }: { blocks: string[] }) {
  return (
    <ol className="flex flex-wrap items-stretch">
      {blocks.map((b, i) => (
        <li key={b} className="flex items-center">
          <span className="rounded-xl bg-canvas px-3 py-2.5 ring-1 ring-line-2">
            <span className="mono block text-[9px] text-accent">{pad(i + 1)}</span>
            <span className="mono block text-[11px] text-fg">{b}</span>
          </span>
          {i < blocks.length - 1 && <span className="h-px w-4 bg-line-2" aria-hidden />}
        </li>
      ))}
    </ol>
  )
}

/* ----------------------------- Calibre 01 ----------------------------- */

function Flagship() {
  const f = projects.flagship
  const demo = useHygieneDemo()
  const [tab, setTab] = useState(f.breakdown[0].id)
  const t = f.breakdown.find((b) => b.id === tab)!

  return (
    <div className="mt-24 grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
      {/* Movement */}
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Fade>
          <div className="rounded-[2rem] bg-surface p-8 sm:p-12">
            <div className="mb-8 flex items-baseline justify-between">
              <span className="label">Movement</span>
              <span className="mono text-[11px] text-accent">CAL. {f.calibre}</span>
            </div>
            <div className="mx-auto max-w-[420px]">
              <CalibreDial stageId={demo.stage.id} stageLabel={demo.stage.label} progress={demo.progress} index={demo.index} total={demo.stages.length} />
            </div>
            <div className="mt-10 flex gap-2">
              <button type="button" onClick={demo.toggle} className={`${pill(true)} flex-1`}>
                <Roll>{demo.playing ? 'Pause' : demo.index === 0 ? 'Simulate a wash' : 'Resume'}</Roll>
              </button>
              <button type="button" onClick={demo.reset} className={pill()}>
                <Roll>Reset</Roll>
              </button>
            </div>
          </div>
        </Fade>
      </div>

      {/* Narrative + breakdown */}
      <div>
        <p className="label !text-accent">Calibre {f.calibre}</p>
        <MaskText as="h3" className="serif mt-5 text-[clamp(3.25rem,7vw,6.5rem)]">
          {f.name}
        </MaskText>
        <Fade delay={0.1}>
          <p className="mt-6 text-[clamp(1.25rem,2vw,1.6rem)] leading-snug text-muted">{f.tagline}</p>
        </Fade>

        <div className="mt-14 grid gap-10 sm:grid-cols-2">
          <Fade>
            <p className="label">The problem</p>
            <Rule className="mt-3" />
            <p className="mt-5 text-[15px] leading-[1.8] text-muted">{f.problem}</p>
          </Fade>
          <Fade delay={0.1}>
            <p className="label">The solution</p>
            <Rule className="mt-3" />
            <p className="mt-5 text-[15px] leading-[1.8] text-muted">{f.solution}</p>
          </Fade>
        </div>

        {/* State sequence */}
        <Fade>
          <p className="label mt-20">State sequence</p>
          <ol className="mt-4 border-t border-line">
            {demo.stages.map((s, i) => {
              const on = i === demo.index
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => demo.jump(i)} className="grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-line py-4 text-left">
                    <span className={`mono text-[11px] transition-colors ${on ? 'text-accent' : 'text-faint'}`}>{pad(i)}</span>
                    <span>
                      <span className={`block text-[15px] transition-colors duration-500 ${on ? 'text-fg' : 'text-muted'}`}>{s.label}</span>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={lux(0.7)} className="block overflow-hidden text-[13px] text-muted">
                            <span className="block pt-1.5">{s.caption}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="mono text-[11px] text-faint">{s.duration.toFixed(1)} s</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </Fade>

        {/* Technical breakdown */}
        <Fade>
          <p className="label mt-20">Technical breakdown</p>
          <div className="mt-4 flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
            {f.breakdown.map((b) => (
              <button key={b.id} type="button" role="tab" aria-selected={tab === b.id} onClick={() => setTab(b.id)} className={`relative isolate shrink-0 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${tab === b.id ? 'border-fg text-canvas' : 'border-line-2 text-muted hover:text-fg'}`}>
                {b.label}
                {tab === b.id && <motion.span layoutId="hh-tab" transition={lux(0.8)} className="absolute inset-0 -z-10 rounded-full bg-fg" />}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.7)} className="pt-8">
              <p className="serif text-[34px]">{t.title}</p>
              <p className="mt-4 max-w-xl text-[15px] leading-[1.8] text-muted">{t.body}</p>
              <SpecTable rows={t.specs} className="mt-8" />
            </motion.div>
          </AnimatePresence>
        </Fade>

        {/* Pipeline */}
        <Fade>
          <p className="label mt-20">Feedback pipeline</p>
          <ol className="mt-4 grid border-t border-line sm:grid-cols-5">
            {f.pipeline.map((p, i) => (
              <li key={p.step} className="border-b border-line py-5 sm:border-b-0 sm:border-r sm:pr-4 sm:last:border-r-0 sm:[&:not(:first-child)]:pl-4">
                <span className="mono text-[10px] text-accent">{pad(i + 1)}</span>
                <p className="mt-2 text-[14px] text-fg">{p.step}</p>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">{p.detail}</p>
              </li>
            ))}
          </ol>
        </Fade>

        <Fade>
          <p className="label mt-20">Impact</p>
          <ul className="mt-4 border-t border-line">
            {f.impact.map((x, i) => (
              <li key={x} className="grid grid-cols-[3rem_1fr] border-b border-line py-4 text-[14px] text-muted">
                <span className="mono text-[11px] text-faint">{pad(i + 1)}</span>
                <Txt>{x}</Txt>
              </li>
            ))}
          </ul>
          {f.github && (
            <a href={f.github} target="_blank" rel="noreferrer" className="label link-draw mt-8 inline-flex items-center gap-2 !text-fg">
              Repository <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.25} />
            </a>
          )}
        </Fade>
      </div>
    </div>
  )
}

/* --------------------------- Monograph table --------------------------- */

const DISCIPLINES: { id: string; label: string; cats: ProjectCategory[] }[] = [
  { id: 'all', label: 'All works', cats: [] },
  { id: 'rf', label: 'RF', cats: ['RF'] },
  { id: 'digital', label: 'Digital hardware', cats: ['FPGA', 'Physical Design'] },
  { id: 'dsp', label: 'Signal processing', cats: ['Signal Processing'] },
  { id: 'embedded', label: 'Embedded', cats: ['Embedded'] },
]

const keySpec = (p: Project) => p.specs.find((s) => !isTodo(s.value))?.value ?? p.tags[0]

function Dossier({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const p = project
  return (
    <Overlay open={!!p} onClose={onClose} label={p?.title ?? 'Dossier'} variant="right">
      {p && (
        <article className="min-h-full p-8 sm:p-12">
          <div className="flex items-center justify-between">
            <p className="label">
              Dossier · <span className="text-accent">{p.category}</span>
            </p>
            <button type="button" onClick={onClose} aria-label="Close dossier" className="text-muted hover:text-fg">
              <X className="h-5 w-5" strokeWidth={1.25} />
            </button>
          </div>
          <div className="rule mt-4" />
          <h3 className="serif mt-10 text-[clamp(2.5rem,5vw,3.75rem)]">{p.title}</h3>
          <p className="mt-5 text-[15px] leading-[1.8] text-muted">{p.summary}</p>

          <p className="label mt-12 mb-4">Block diagram</p>
          <BlockDiagram blocks={p.blocks} />

          <p className="label mt-12 mb-4">Technical parameters</p>
          <SpecTable rows={[...p.specs, { label: 'Year', value: p.year }]} />

          <p className="label mt-12 mb-4">Notes</p>
          <p className="text-[14px] leading-[1.8] text-muted">
            <Txt>{p.description}</Txt>
          </p>

          <div className="mt-12 flex flex-wrap gap-2">
            {p.tags.map((t) => (
              <span key={t} className="mono rounded-full border border-line-2 px-3 py-1 text-[10px] text-muted">
                {t}
              </span>
            ))}
          </div>

          <div className="mt-12 border-t border-line pt-6">
            {p.github ? (
              <a href={p.github} target="_blank" rel="noreferrer" className={pill(true)}>
                <Roll>View repository</Roll> <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.25} />
              </a>
            ) : (
              <span className="label">Repository link to follow</span>
            )}
          </div>
        </article>
      )}
    </Overlay>
  )
}

function Monograph({ anchor }: { anchor?: string }) {
  const [disc, setDisc] = useState('all')
  const [open, setOpen] = useState<Project | null>(null)
  const d = DISCIPLINES.find((x) => x.id === disc)!
  const list = projects.projects.filter((p) => !d.cats.length || d.cats.includes(p.category))
  const tabs = DISCIPLINES.filter((x) => !x.cats.length || projects.projects.some((p) => x.cats.includes(p.category)))

  useEffect(() => {
    const p = anchor?.startsWith('project-') && projects.projects.find((x) => `project-${x.id}` === anchor)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p) setOpen(p)
  }, [anchor])

  return (
    <div id="monograph" className="mt-40 scroll-mt-24 md:pb-24">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <div>
          <p className="label">RF & Digital Hardware</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            The Monograph
          </MaskText>
        </div>
        <Fade className="self-end">
          <p className="max-w-xl text-[15px] leading-[1.8] text-muted">Directional antennas and signal systems; Verilog, FPGAs and a RISC-V physical design pipeline; MATLAB signal processing. Select a work to open its dossier.</p>
        </Fade>
      </div>

      <div className="mt-14 flex gap-2 overflow-x-auto no-scrollbar">
        {tabs.map((x) => (
          <button key={x.id} type="button" onClick={() => setDisc(x.id)} className={`relative isolate shrink-0 rounded-full border px-4 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${disc === x.id ? 'border-fg text-canvas' : 'border-line-2 text-muted hover:text-fg'}`}>
            {x.label}
            {disc === x.id && <motion.span layoutId="mono-tab" transition={lux(0.8)} className="absolute inset-0 -z-10 rounded-full bg-fg" />}
          </button>
        ))}
      </div>

      <motion.ol layout className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-14 md:grid-cols-2">
        <AnimatePresence initial={false}>
          {list.map((p) => {
            const n = projects.projects.indexOf(p)
            return (
              <motion.li key={p.id} id={`project-${p.id}`} layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.8)} className="scroll-mt-24 md:[&:nth-child(even)]:translate-y-24">
                <button type="button" onClick={() => setOpen(p)} data-cursor="Open" className="group block w-full text-left">
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-[1.75rem] md:rounded-[2rem]">
                    <span className="block h-full w-full transition-transform duration-[1.2s] ease-lux group-hover:scale-[1.06]">
                      <ProjectArt category={p.category} seed={n + 1} />
                    </span>
                    <span className="absolute left-5 top-5 flex gap-2">
                      <span className="rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] font-medium tracking-[0.08em] text-fg uppercase">{p.category}</span>
                      {!isTodo(p.year) && <span className="mono rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] text-fg">{p.year}</span>}
                    </span>
                    <span className="mono absolute right-6 bottom-4 text-[clamp(3rem,6vw,5rem)] leading-none font-medium text-white/85">{pad(n + 2)}</span>
                  </span>
                  <span className="mt-5 flex items-start justify-between gap-6">
                    <span>
                      <span className="serif block text-[clamp(1.75rem,2.6vw,2.5rem)]">{p.title}</span>
                      <span className="mt-2 block max-w-md text-[14px] leading-relaxed text-muted">{p.summary}</span>
                    </span>
                    <span className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line-2 transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" strokeWidth={1.5} />
                    </span>
                  </span>
                  <span className="mono mt-3 block text-[11px] text-faint">
                    <Txt>{keySpec(p)}</Txt>
                  </span>
                </button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </motion.ol>

      <Dossier project={open} onClose={() => setOpen(null)} />
    </div>
  )
}

/* --------------------------- Discipline specs --------------------------- */

function Disciplines() {
  return (
    <div id="disciplines" className="mt-40 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="label">Specifications</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            Disciplines
          </MaskText>
        </div>
        {profile.cvUrl ? (
          <a href={mediaSrc(profile.cvUrl)} download className={pill()}>
            <Download className="h-3.5 w-3.5" strokeWidth={1.25} /> <Roll>Curriculum vitae</Roll>
          </a>
        ) : (
          <span className="label" title="Set cvUrl in src/data/profile.json">
            Curriculum vitae — to follow
          </span>
        )}
      </div>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {profile.skills.map((g, i) => (
          <Fade key={g.id} delay={i * 0.06} className="rounded-[1.75rem] bg-surface p-7 transition-colors duration-500 hover:bg-surface-2">
            <span className="mono text-[11px] text-accent">{pad(i + 1)}</span>
            <p className="serif mt-3 text-[28px]">{g.title}</p>
            <p className="mt-1 text-[12px] text-muted">{g.summary}</p>
            <dl className="mt-6 space-y-4">
              {g.items.map((it) => (
                <div key={it.name}>
                  <dt className="text-[13px] text-fg">{it.name}</dt>
                  <dd className="mt-0.5 text-[12px] leading-relaxed text-muted">
                    <Txt>{it.detail}</Txt>
                  </dd>
                </div>
              ))}
            </dl>
          </Fade>
        ))}
      </div>
    </div>
  )
}

export function Calibre({ anchor }: { anchor?: string }) {
  return (
    <section className="pb-28 md:pb-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="calibre" index="01" label="Calibre & Craft" title="Featured Calibre" />
        <Flagship />
        <Monograph anchor={anchor} />
        <Disciplines />
      </div>
    </section>
  )
}
