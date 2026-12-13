import { ArrowRight, ArrowUpRight, Download, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CalibreDial, useHygieneDemo } from '../components/CalibreDial'
import { Overlay } from '../components/Overlay'
import { mediaSrc } from '../components/Plate'
import { Fade, MaskText, Rule, SectionHead } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { isTodo, profile, projects, type InfoboxRow, type Project, type ProjectCategory } from '../data'
import { lux, pad } from '../lib/motion'

function SpecTable({ rows, className = '' }: { rows: InfoboxRow[]; className?: string }) {
  return (
    <dl className={`border-t border-hairline ${className}`}>
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 border-b border-hairline py-3.5 text-[13px]">
          <dt className="label !text-[10px] self-center">{r.label}</dt>
          <dd className="text-ivory">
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
          <span className="border border-hairline-2 px-3 py-2.5">
            <span className="mono block text-[9px] text-gold">{pad(i + 1)}</span>
            <span className="mono block text-[11px] text-ivory">{b}</span>
          </span>
          {i < blocks.length - 1 && <span className="h-px w-4 bg-hairline-2" aria-hidden />}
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
          <div className="border border-hairline bg-slate p-8 sm:p-12">
            <div className="mb-8 flex items-baseline justify-between">
              <span className="label">Movement</span>
              <span className="mono text-[11px] text-gold">CAL. {f.calibre}</span>
            </div>
            <div className="mx-auto max-w-[420px]">
              <CalibreDial stageId={demo.stage.id} stageLabel={demo.stage.label} progress={demo.progress} index={demo.index} total={demo.stages.length} />
            </div>
            <div className="mt-10 flex border-t border-hairline">
              <button type="button" onClick={demo.toggle} className="flex-1 py-4 text-[11px] font-medium tracking-[0.2em] uppercase text-ivory transition-colors hover:bg-ivory hover:text-obsidian">
                {demo.playing ? 'Pause' : demo.index === 0 ? 'Simulate a wash' : 'Resume'}
              </button>
              <button type="button" onClick={demo.reset} className="border-l border-hairline px-6 text-[11px] font-medium tracking-[0.2em] uppercase text-rhodium transition-colors hover:text-ivory">
                Reset
              </button>
            </div>
          </div>
        </Fade>
      </div>

      {/* Narrative + breakdown */}
      <div>
        <p className="label !text-gold">Calibre {f.calibre}</p>
        <MaskText as="h3" className="serif mt-5 text-[clamp(3.25rem,7vw,6.5rem)]">
          {f.name}
        </MaskText>
        <Fade delay={0.1}>
          <p className="serif mt-6 text-[clamp(1.5rem,2.4vw,2rem)] italic text-steel">{f.tagline}</p>
        </Fade>

        <div className="mt-14 grid gap-10 sm:grid-cols-2">
          <Fade>
            <p className="label">The problem</p>
            <Rule className="mt-3" />
            <p className="mt-5 text-[15px] leading-[1.8] text-rhodium">{f.problem}</p>
          </Fade>
          <Fade delay={0.1}>
            <p className="label">The solution</p>
            <Rule className="mt-3" />
            <p className="mt-5 text-[15px] leading-[1.8] text-rhodium">{f.solution}</p>
          </Fade>
        </div>

        {/* State sequence */}
        <Fade>
          <p className="label mt-20">State sequence</p>
          <ol className="mt-4 border-t border-hairline">
            {demo.stages.map((s, i) => {
              const on = i === demo.index
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => demo.jump(i)} className="grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-hairline py-4 text-left">
                    <span className={`mono text-[11px] transition-colors ${on ? 'text-gold' : 'text-rhodium-2'}`}>{pad(i)}</span>
                    <span>
                      <span className={`block text-[15px] transition-colors duration-500 ${on ? 'text-ivory' : 'text-rhodium'}`}>{s.label}</span>
                      <AnimatePresence initial={false}>
                        {on && (
                          <motion.span initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={lux(0.7)} className="block overflow-hidden text-[13px] text-rhodium">
                            <span className="block pt-1.5">{s.caption}</span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <span className="mono text-[11px] text-rhodium-2">{s.duration.toFixed(1)} s</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </Fade>

        {/* Technical breakdown */}
        <Fade>
          <p className="label mt-20">Technical breakdown</p>
          <div className="mt-4 flex gap-8 overflow-x-auto border-b border-hairline no-scrollbar" role="tablist">
            {f.breakdown.map((b) => (
              <button key={b.id} type="button" role="tab" aria-selected={tab === b.id} onClick={() => setTab(b.id)} className={`relative shrink-0 pb-3 text-[11px] font-medium tracking-[0.2em] uppercase transition-colors ${tab === b.id ? 'text-ivory' : 'text-rhodium-2 hover:text-rhodium'}`}>
                {b.label}
                {tab === b.id && <motion.span layoutId="hh-tab" transition={lux(0.8)} className="absolute inset-x-0 -bottom-px h-px bg-gold" />}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.7)} className="pt-8">
              <p className="serif text-[34px]">{t.title}</p>
              <p className="mt-4 max-w-xl text-[15px] leading-[1.8] text-rhodium">{t.body}</p>
              <SpecTable rows={t.specs} className="mt-8" />
            </motion.div>
          </AnimatePresence>
        </Fade>

        {/* Pipeline */}
        <Fade>
          <p className="label mt-20">Feedback pipeline</p>
          <ol className="mt-4 grid border-t border-hairline sm:grid-cols-5">
            {f.pipeline.map((p, i) => (
              <li key={p.step} className="border-b border-hairline py-5 sm:border-b-0 sm:border-r sm:pr-4 sm:last:border-r-0 sm:[&:not(:first-child)]:pl-4">
                <span className="mono text-[10px] text-gold">{pad(i + 1)}</span>
                <p className="mt-2 text-[14px] text-ivory">{p.step}</p>
                <p className="mt-2 text-[12px] leading-relaxed text-rhodium">{p.detail}</p>
              </li>
            ))}
          </ol>
        </Fade>

        <Fade>
          <p className="label mt-20">Impact</p>
          <ul className="mt-4 border-t border-hairline">
            {f.impact.map((x, i) => (
              <li key={x} className="grid grid-cols-[3rem_1fr] border-b border-hairline py-4 text-[14px] text-rhodium">
                <span className="mono text-[11px] text-rhodium-2">{pad(i + 1)}</span>
                <Txt>{x}</Txt>
              </li>
            ))}
          </ul>
          {f.github && (
            <a href={f.github} target="_blank" rel="noreferrer" className="label link-draw mt-8 inline-flex items-center gap-2 !text-ivory">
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
              Dossier · <span className="text-gold">{p.category}</span>
            </p>
            <button type="button" onClick={onClose} aria-label="Close dossier" className="text-rhodium hover:text-ivory">
              <X className="h-5 w-5" strokeWidth={1.25} />
            </button>
          </div>
          <div className="rule mt-4" />
          <h3 className="serif mt-10 text-[clamp(2.5rem,5vw,3.75rem)]">{p.title}</h3>
          <p className="mt-5 text-[15px] leading-[1.8] text-rhodium">{p.summary}</p>

          <p className="label mt-12 mb-4">Block diagram</p>
          <BlockDiagram blocks={p.blocks} />

          <p className="label mt-12 mb-4">Technical parameters</p>
          <SpecTable rows={[...p.specs, { label: 'Year', value: p.year }]} />

          <p className="label mt-12 mb-4">Notes</p>
          <p className="text-[14px] leading-[1.8] text-rhodium">
            <Txt>{p.description}</Txt>
          </p>

          <div className="mt-12 flex flex-wrap gap-2">
            {p.tags.map((t) => (
              <span key={t} className="mono border border-hairline px-2.5 py-1 text-[10px] text-rhodium">
                {t}
              </span>
            ))}
          </div>

          <div className="mt-12 border-t border-hairline pt-6">
            {p.github ? (
              <a href={p.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 bg-ivory px-6 py-3.5 text-[11px] font-medium tracking-[0.2em] uppercase text-obsidian">
                View repository <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.25} />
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
    <div id="monograph" className="mt-40 scroll-mt-24">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <div>
          <p className="label">RF & Digital Hardware</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            The Monograph
          </MaskText>
        </div>
        <Fade className="self-end">
          <p className="max-w-xl text-[15px] leading-[1.8] text-rhodium">Directional antennas and signal systems; Verilog, FPGAs and a RISC-V physical design pipeline; MATLAB signal processing. Select a work to open its dossier.</p>
        </Fade>
      </div>

      <div className="mt-14 flex gap-8 overflow-x-auto border-b border-hairline no-scrollbar">
        {tabs.map((x) => (
          <button key={x.id} type="button" onClick={() => setDisc(x.id)} className={`relative shrink-0 pb-3 text-[11px] font-medium tracking-[0.2em] uppercase transition-colors ${disc === x.id ? 'text-ivory' : 'text-rhodium-2 hover:text-rhodium'}`}>
            {x.label}
            {disc === x.id && <motion.span layoutId="mono-tab" transition={lux(0.8)} className="absolute inset-x-0 -bottom-px h-px bg-gold" />}
          </button>
        ))}
      </div>

      <div className="hidden grid-cols-[4rem_minmax(0,5fr)_minmax(0,2fr)_minmax(0,3fr)_2rem] gap-6 border-b border-hairline py-3 md:grid">
        {['No.', 'Work', 'Discipline', 'Key parameter', ''].map((h) => (
          <span key={h} className="label !text-[10px]">
            {h}
          </span>
        ))}
      </div>
      <motion.ol layout>
        <AnimatePresence initial={false}>
          {list.map((p) => (
            <motion.li key={p.id} id={`project-${p.id}`} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={lux(0.6)} className="scroll-mt-24 border-b border-hairline">
              <button type="button" onClick={() => setOpen(p)} className="group grid w-full grid-cols-[3rem_1fr_auto] items-baseline gap-x-6 gap-y-1 py-7 text-left md:grid-cols-[4rem_minmax(0,5fr)_minmax(0,2fr)_minmax(0,3fr)_2rem]">
                <span className="mono text-[12px] text-gold">{pad(projects.projects.indexOf(p) + 2)}</span>
                <span>
                  <span className="serif block text-[clamp(1.75rem,2.6vw,2.4rem)] transition-colors duration-500 group-hover:text-gold">{p.title}</span>
                  <span className="mt-1 block text-[13px] text-rhodium">{p.summary}</span>
                </span>
                <span className="label hidden md:block">{p.category}</span>
                <span className="mono hidden text-[12px] text-steel md:block">
                  <Txt>{keySpec(p)}</Txt>
                </span>
                <ArrowRight className="h-4 w-4 text-rhodium transition-transform duration-500 group-hover:translate-x-1 group-hover:text-gold" strokeWidth={1.25} />
              </button>
            </motion.li>
          ))}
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
          <a href={mediaSrc(profile.cvUrl)} download className="inline-flex items-center gap-3 border border-hairline-2 px-6 py-3.5 text-[11px] font-medium tracking-[0.2em] uppercase transition-colors hover:bg-ivory hover:text-obsidian">
            <Download className="h-3.5 w-3.5" strokeWidth={1.25} /> Curriculum vitae
          </a>
        ) : (
          <span className="label" title="Set cvUrl in src/data/profile.json">
            Curriculum vitae — to follow
          </span>
        )}
      </div>
      <Rule className="mt-10" />
      <div className="grid sm:grid-cols-2 xl:grid-cols-4">
        {profile.skills.map((g, i) => (
          <Fade key={g.id} delay={i * 0.06} className="border-b border-hairline py-8 sm:border-r sm:pr-8 sm:[&:nth-child(2n)]:border-r-0 xl:[&:nth-child(2n)]:border-r xl:last:!border-r-0 sm:[&:nth-child(n+2)]:pl-8 xl:[&:nth-child(n+2)]:pl-8">
            <span className="mono text-[11px] text-gold">{pad(i + 1)}</span>
            <p className="serif mt-3 text-[28px]">{g.title}</p>
            <p className="mt-1 text-[12px] text-rhodium">{g.summary}</p>
            <dl className="mt-6 space-y-4">
              {g.items.map((it) => (
                <div key={it.name}>
                  <dt className="text-[13px] text-ivory">{it.name}</dt>
                  <dd className="mt-0.5 text-[12px] leading-relaxed text-rhodium">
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
    <section className="border-b border-hairline py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="calibre" index="01" label="Calibre & Craft" title="Featured Calibre" lede={profile.bio.split(' TODO')[0]} />
        <Flagship />
        <Monograph anchor={anchor} />
        <Disciplines />
      </div>
    </section>
  )
}
