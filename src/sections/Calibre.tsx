import { ArrowUpRight, Download, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Loops } from '../components/Loops'
import { BleedRule } from '../components/Marks'
import { Overlay } from '../components/Overlay'
import { mediaSrc } from '../components/Plate'
import { Fade, MaskText, SectionHead } from '../components/Reveal'
import { ProjectArt } from '../components/ProjectArt'
import { pill, Roll } from '../components/Roll'
import { Txt } from '../components/Txt'
import { isTodo, profile, projects, type InfoboxRow, type Project } from '../data'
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

/* --------------------------- Projects --------------------------- */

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
  const [open, setOpen] = useState<Project | null>(null)
  const list = projects.projects

  useEffect(() => {
    const p = anchor?.startsWith('project-') && projects.projects.find((x) => `project-${x.id}` === anchor)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (p) setOpen(p)
  }, [anchor])

  return (
    <div id="monograph" className="mt-rhythm-2 scroll-mt-24 md:pb-16">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <div>
          <p className="label">RF Engineering</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            Projects
          </MaskText>
        </div>
        <Fade className="self-end">
          <p className="max-w-xl text-[15px] leading-[1.8] text-muted">Directional antennas, link budgets and signal systems. Select a project to open its dossier.</p>
        </Fade>
      </div>

      <motion.ol layout className="mt-rhythm grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-14 md:grid-cols-2">
        <AnimatePresence initial={false}>
          {list.map((p) => {
            const n = projects.projects.indexOf(p)
            return (
              <motion.li key={p.id} id={`project-${p.id}`} layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.8)} className="scroll-mt-24 md:[&:nth-child(even)]:translate-y-16">
                <button type="button" onClick={() => setOpen(p)} data-cursor="Open" className="group block w-full text-left">
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-[1.75rem] md:rounded-[2rem]">
                    <span className="block h-full w-full transition-transform duration-[1.2s] ease-lux group-hover:scale-[1.06]">
                      <ProjectArt category={p.category} seed={n + 1} />
                    </span>
                    <span className="absolute left-5 top-5 flex gap-2">
                      <span className="rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] font-medium tracking-[0.08em] text-fg uppercase">{p.category}</span>
                      {!isTodo(p.year) && <span className="mono rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] text-fg">{p.year}</span>}
                    </span>
                    <span className="mono absolute right-6 bottom-4 text-[clamp(3rem,6vw,5rem)] leading-none font-medium text-white/85">{pad(n + 1)}</span>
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

/** Skills as a full-bleed strip: hairlines edge to edge, the group stated large on the left, its items in a crisp grid on the right. */
function Disciplines() {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div id="disciplines" ref={ref} className="relative isolate mt-rhythm-2 scroll-mt-24">
      <Loops target={ref} variant="skills" tone={0.22} />
      <div className="relative z-10 mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-6 px-5 md:px-10">
        <div>
          <p className="label">Specifications</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            Skills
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
      {/* Open strip on the page's own ground: the loop threads through it, left of the items (`data-loop-avoid`). */}
      <div className="relative z-10 mt-rhythm">
        <BleedRule />
        {profile.skills.map((g, i) => (
          <div key={g.id}>
            {i > 0 && <BleedRule />}
            <div className="mx-auto grid max-w-[1600px] gap-8 px-5 py-rhythm md:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <Fade>
                <span className="mono text-[11px] text-accent">{pad(i + 1)}</span>
                <p className="serif mt-3 text-[clamp(2.25rem,3.6vw,3.5rem)]">{g.title}</p>
                <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">{g.summary}</p>
              </Fade>
              <dl data-loop-avoid className="grid self-start sm:grid-cols-2 sm:gap-x-10">
                {g.items.map((it, k) => (
                  <Fade key={it.name} delay={0.05 * k} className="border-t border-line py-5">
                    <dt className="flex items-baseline gap-3 text-[15px] text-fg">
                      <span className="mono text-[10px] text-faint">
                        {pad(i + 1)}.{k + 1}
                      </span>
                      {it.name}
                    </dt>
                    <dd className="mt-1.5 text-[13px] leading-relaxed text-muted">
                      <Txt>{it.detail}</Txt>
                    </dd>
                  </Fade>
                ))}
              </dl>
            </div>
          </div>
        ))}
        <BleedRule />
      </div>
    </div>
  )
}

export function Calibre({ anchor }: { anchor?: string }) {
  return (
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="calibre" index="01" label="RF engineering" title="Career" segment="career" />
        <Monograph anchor={anchor} />
      </div>
      <Disciplines />
    </section>
  )
}
