import { ArrowUpRight, Download, ImageIcon, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Loops } from '../components/Loops'
import { LogoBand } from '../components/LogoBand'
import { BleedRule } from '../components/Marks'
import { Overlay } from '../components/Overlay'
import { Photo } from '../components/Photo'
import { ProjectArt } from '../components/ProjectArt'
import { Fade, MaskText, SectionHead } from '../components/Reveal'
import { pill, Roll } from '../components/Roll'
import { Txt } from '../components/Txt'
import { isTodo, profile, projects, type InfoboxRow, type Project } from '../data'
import { mediaSrc } from '../lib/media'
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
    <ol className="flex flex-wrap items-stretch gap-y-2">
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

/** A CV download pill, wherever the CV is offered. */
function CvPill() {
  if (!profile.cvUrl) return null
  return (
    <a href={mediaSrc(profile.cvUrl)} download="Takudzwa-Masendeke-CV.pdf" className={pill()}>
      <Download className="h-3.5 w-3.5" strokeWidth={1.25} /> <Roll>Curriculum vitae</Roll>
    </a>
  )
}

/* --------------------------- Projects --------------------------- */

const keySpec = (p: Project) => p.specs.find((s) => !isTodo(s.value))?.value ?? p.tags[0]

/** The app's screenshots, home page first; a quiet placeholder until they are added. */
function Shots({ p }: { p: Project }) {
  const shots = p.shots ?? []
  if (!shots.length) {
    return (
      <div className="flex aspect-[16/9] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-2 bg-surface/60 text-center">
        <ImageIcon className="h-6 w-6 text-faint" strokeWidth={1.25} />
        <span className="label !text-faint">{p.stack.includes('Altair Feko') ? 'Feko model and plots to follow' : "Screenshots of the app's home page to follow"}</span>
      </div>
    )
  }
  return (
    <ul className="-mx-8 flex snap-x snap-mandatory scroll-px-8 gap-4 overflow-x-auto px-8 pb-2 sm:-mx-12 sm:scroll-px-12 sm:px-12">
      {shots.map((s) => (
        <li key={s.src} className="w-[85%] shrink-0 snap-start">
          {/* Figures and screenshots sit on white (their own ground); the full image opens in a new tab. */}
          <a href={mediaSrc(s.src)} target="_blank" rel="noopener" data-cursor="View" className="block aspect-[16/10] overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            <Photo path={s.src} alt={s.caption} className="h-full w-full object-contain p-2" />
          </a>
          <span className="mt-2 block text-[12px] leading-relaxed text-muted">{s.caption}</span>
        </li>
      ))}
    </ul>
  )
}

/** "How it works": the method behind the project, step by step, each with the relation it rests on. */
function How({ p }: { p: Project }) {
  return (
    <ol className="border-t border-line">
      {p.how.map((h, i) => (
        <li key={h.title} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 border-b border-line py-6">
          <span className="mono pt-1 text-[11px] text-accent">{pad(i + 1)}</span>
          <div className="min-w-0">
            <p className="text-[16px] leading-snug text-fg">{h.title}</p>
            <p className="mt-2 text-[14px] leading-[1.75] text-muted">{h.body}</p>
            {h.math && <p className="mono mt-3 rounded-xl bg-surface px-4 py-3 text-[12.5px] leading-relaxed text-fg">{h.math}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Dossier({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const p = project
  const n = p ? projects.projects.indexOf(p) + 1 : 0
  return (
    <Overlay open={!!p} onClose={onClose} label={p?.title ?? 'Project'} variant="right">
      {p && (
        <article className="min-h-full p-8 sm:p-12">
          <div className="flex items-center justify-between">
            <p className="label">
              Project <span className="mono text-accent">{pad(n)}</span> · {p.category}
            </p>
            <button type="button" onClick={onClose} aria-label="Close project" className="text-muted hover:text-fg">
              <X className="h-5 w-5" strokeWidth={1.25} />
            </button>
          </div>
          <div className="rule mt-4" />
          <h3 className="serif mt-10 text-[clamp(2.5rem,5vw,3.75rem)]">{p.title}</h3>
          <p className="mt-5 text-[15px] leading-[1.8] text-muted">{p.summary}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            {p.stack.map((t) => (
              <span key={t} className="rounded-full bg-fg px-3 py-1 text-[11px] text-canvas">
                {t}
              </span>
            ))}
            {!isTodo(p.year) && <span className="mono rounded-full border border-line-2 px-3 py-1 text-[11px] text-muted">{p.year}</span>}
          </div>

          <div className="mt-10">
            <Shots p={p} />
          </div>

          <p className="label mt-14 mb-2">How it works</p>
          <How p={p} />

          <p className="label mt-14 mb-4">Block diagram</p>
          <BlockDiagram blocks={p.blocks} />

          <p className="label mt-14 mb-4">Technical parameters</p>
          <SpecTable rows={[...p.specs, { label: 'Year', value: p.year }]} />

          <p className="label mt-14 mb-4">Notes</p>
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
          <p className="max-w-xl text-[15px] leading-[1.8] text-muted">An antenna designed in Feko and three RF design tools: impedance matching, transmission lines and radio coverage. Open a project to see how it works.</p>
        </Fade>
      </div>

      <motion.ol layout className="mt-rhythm grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-14 md:grid-cols-2">
        <AnimatePresence initial={false}>
          {list.map((p) => {
            const n = projects.projects.indexOf(p)
            return (
              <motion.li key={p.id} id={`project-${p.id}`} layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={lux(0.8)} className="scroll-mt-24 md:[&:nth-child(even)]:translate-y-16">
                <button type="button" onClick={() => setOpen(p)} data-cursor="Open" className="group block w-full text-left">
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-surface md:rounded-[2rem]">
                    <span className="block h-full w-full transition-transform duration-[1.2s] ease-lux group-hover:scale-[1.06]">
                      {p.cover ? <Photo path={p.cover} alt="" className="h-full w-full object-cover" /> : <ProjectArt category={p.category} art={p.art} seed={n + 1} />}
                    </span>
                    <span className="absolute left-5 top-5 flex gap-2">
                      {p.stack.map((t) => (
                        <span key={t} className="rounded-full bg-canvas/90 px-3 py-1.5 text-[10px] font-medium tracking-[0.08em] text-fg uppercase">
                          {t}
                        </span>
                      ))}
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

/* --------------------------- Record --------------------------- */

/** Experience as a short timeline, then certifications and awards side by side. */
function Record() {
  const experience = profile.experience ?? []
  const certs = profile.certifications ?? []
  const awards = profile.awards ?? []
  if (!experience.length && !certs.length && !awards.length) return null
  return (
    <div id="record" className="mt-rhythm-2 scroll-mt-24">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <div>
          <p className="label">Record</p>
          <MaskText as="h3" className="serif mt-5 text-[clamp(2.75rem,5.5vw,4.75rem)]">
            Experience
          </MaskText>
          <div className="mt-8">
            <CvPill />
          </div>
        </div>
        <ol className="self-end border-t border-line">
          {experience.map((e, i) => (
            <li key={`${e.org}-${e.period}`}>
              <Fade delay={0.05 * i} className="grid gap-2 border-b border-line py-7 sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] sm:gap-8">
                <span className="mono pt-1 text-[12px] text-muted">{e.period}</span>
                <div>
                  <p className="text-[18px] leading-snug text-fg">{e.role}</p>
                  <p className="mt-1 text-[14px] text-muted">
                    {e.org} · {e.place}
                  </p>
                  <ul className="mt-4 space-y-2">
                    {e.points.map((pt) => (
                      <li key={pt} className="relative pl-4 text-[14px] leading-relaxed text-muted before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2 before:bg-accent">
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>
              </Fade>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-rhythm grid grid-cols-[minmax(0,1fr)] gap-x-24 gap-y-14 lg:grid-cols-2">
        {certs.length > 0 && (
          <div>
            <p className="label">Certifications</p>
            <ul className="mt-5 border-t border-line">
              {certs.map((c, i) => (
                <li key={c.name}>
                  <Fade delay={0.04 * i} className="border-b border-line py-5">
                    <div className="flex items-baseline justify-between gap-6">
                      <p className="text-[16px] text-fg">{c.name}</p>
                      {c.year && <span className="mono shrink-0 text-[11px] text-faint">{c.year}</span>}
                    </div>
                    {(c.issuer || c.detail) && (
                      <p className="mt-1 text-[13px] leading-relaxed text-muted">
                        {c.issuer}
                        {c.issuer && c.detail ? ' — ' : ''}
                        {c.detail && <Txt>{c.detail}</Txt>}
                      </p>
                    )}
                    {c.modules && (
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {c.modules.map((m) => (
                          <li key={m.label} className="rounded-full border border-line-2 px-3 py-1 text-[11px] text-fg">
                            {m.label} <span className="mono text-accent">{m.value}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Fade>
                </li>
              ))}
            </ul>
          </div>
        )}
        {awards.length > 0 && (
          <div>
            <p className="label">Awards & honours</p>
            <ul className="mt-5 border-t border-line">
              {awards.map((a, i) => (
                <li key={a.name}>
                  <Fade delay={0.04 * i} className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-4 border-b border-line py-5">
                    <span className="mono pt-0.5 text-[11px] text-faint">{a.year || '—'}</span>
                    <div>
                      <p className="text-[16px] text-fg">{a.name}</p>
                      {a.detail && <p className="mt-1 text-[13px] leading-relaxed text-muted">{a.detail}</p>}
                    </div>
                  </Fade>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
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
          <CvPill />
        ) : (
          <span className="label" title="Set cvUrl in src/data/profile.json">
            Curriculum vitae — to follow
          </span>
        )}
      </div>
      {/* Open strip on the page's own ground: the loop threads through it, left of the items (`data-loop-avoid`). */}
      <div className="relative z-10 mt-rhythm">
        <BleedRule />
        <LogoBand />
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
        <Record />
      </div>
      <Disciplines />
    </section>
  )
}
