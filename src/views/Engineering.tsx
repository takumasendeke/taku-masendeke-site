import { ArrowRight, ChevronDown, Download, FolderGit2, Pause, Play, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { HygieneRing, useHygieneDemo } from '../components/HygieneRing'
import { Reveal, SectionHeader } from '../components/Reveal'
import { Sheet } from '../components/Sheet'
import { Txt } from '../components/Txt'
import { mediaSrc } from '../components/Plate'
import { profile, projects, type InfoboxRow, type Project, type ProjectCategory } from '../data'
import { spring } from '../lib/motion'

function SpecList({ rows }: { rows: InfoboxRow[] }) {
  return (
    <dl className="divide-y divide-hairline">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-3 text-[14px]">
          <dt className="text-ink-3">{r.label}</dt>
          <dd className="text-ink">
            <Txt>{r.value}</Txt>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function BlockDiagram({ blocks }: { blocks: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {blocks.map((b, i) => (
        <div key={b} className="flex items-center gap-2">
          <span className="rounded-xl bg-white/[0.05] px-3 py-2 font-mono text-[12px] text-ink shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]">{b}</span>
          {i < blocks.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.5} />}
        </div>
      ))}
    </div>
  )
}

function HygieneHero() {
  const f = projects.flagship
  const demo = useHygieneDemo()

  return (
    <section id="hygiene-hero" className="scroll-mt-24">
      <Reveal>
        <div className="surface overflow-hidden rounded-[32px]">
          <div className="px-6 pb-4 pt-12 text-center sm:px-12 sm:pt-16">
            <p className="eyebrow">Flagship project</p>
            <h2 className="display mt-3 text-[clamp(2.75rem,8vw,6rem)]">{f.name}</h2>
            <p className="mx-auto mt-3 max-w-xl text-[clamp(1.1rem,2.2vw,1.5rem)] font-medium tracking-tight text-ink-2">{f.tagline}</p>
          </div>

          {/* Interactive state demo */}
          <div className="grid items-center gap-8 px-6 py-10 sm:px-12 md:grid-cols-[auto_1fr]">
            <div className="flex flex-col items-center">
              <HygieneRing stageId={demo.stage.id} progress={demo.progress} size={260} />
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => (demo.playing ? demo.setPlaying(false) : demo.start())}
                  className="flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-obsidian"
                >
                  {demo.playing ? <Pause className="h-4 w-4" strokeWidth={2} /> : <Play className="h-4 w-4" strokeWidth={2} />}
                  {demo.playing ? 'Pause' : demo.index === 0 ? 'Simulate a wash' : 'Resume'}
                </button>
                <button type="button" onClick={demo.reset} aria-label="Reset demo" className="flex h-10 w-10 items-center justify-center rounded-full shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]">
                  <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
            <ol className="space-y-1">
              {demo.stages.map((s, i) => {
                const active = i === demo.index
                return (
                  <li key={s.id}>
                    <button type="button" onClick={() => demo.jump(i)} className="relative flex w-full items-start gap-4 rounded-2xl px-4 py-3 text-left">
                      {active && <motion.span layoutId="hh-stage" transition={spring} className="absolute inset-0 rounded-2xl bg-white/[0.06]" />}
                      <span className={`relative mt-0.5 w-5 text-[12px] tabular-nums ${active ? 'text-ink' : 'text-ink-3'}`}>{String(i).padStart(2, '0')}</span>
                      <span className="relative">
                        <span className={`block text-[15px] font-semibold ${active ? 'text-ink' : 'text-ink-2'}`}>{s.label}</span>
                        <AnimatePresence initial={false}>
                          {active && (
                            <motion.span initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={spring} className="block overflow-hidden text-[13px] text-ink-2">
                              {s.caption}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </Reveal>

      {/* Problem → solution */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Reveal>
          <div className="surface h-full rounded-[28px] p-7 sm:p-9">
            <p className="eyebrow">The problem</p>
            <p className="mt-3 text-[clamp(1.15rem,2vw,1.45rem)] font-medium leading-snug tracking-tight">{f.problem}</p>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="surface h-full rounded-[28px] p-7 sm:p-9">
            <p className="eyebrow">The solution</p>
            <p className="mt-3 text-[clamp(1.15rem,2vw,1.45rem)] font-medium leading-snug tracking-tight">{f.solution}</p>
          </div>
        </Reveal>
      </div>

      {/* Architecture */}
      <Reveal>
        <div className="surface mt-4 rounded-[28px] p-7 sm:p-9">
          <p className="eyebrow">System architecture</p>
          <div className="mt-6 grid gap-px overflow-hidden rounded-2xl bg-hairline sm:grid-cols-2 lg:grid-cols-4">
            {f.architecture.map((layer) => (
              <div key={layer.layer} className="bg-elevated p-5">
                <p className="text-[15px] font-semibold">{layer.layer}</p>
                <ul className="mt-3 space-y-2 text-[13px] text-ink-2">
                  {layer.components.map((c) => (
                    <li key={c}>
                      <Txt>{c}</Txt>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="eyebrow mt-10">Hardware & sensor pipeline</p>
          <ol className="mt-5 grid gap-4 sm:grid-cols-5">
            {f.pipeline.map((p, i) => (
              <li key={p.step} className="relative">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-[12px] font-semibold tabular-nums">{i + 1}</span>
                  <span className="text-[15px] font-semibold">{p.step}</span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{p.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Reveal>
          <div className="surface h-full rounded-[28px] p-7 sm:p-9">
            <p className="eyebrow">Impact</p>
            <ul className="mt-4 space-y-3">
              {f.impact.map((x) => (
                <li key={x} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-go" />
                  <Txt>{x}</Txt>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <div className="surface h-full rounded-[28px] p-7 sm:p-9">
            <p className="eyebrow mb-2">Tech specs</p>
            <SpecList rows={f.specs} />
            {f.github && (
              <a href={f.github} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 text-[14px] font-medium text-signal">
                <FolderGit2 className="h-4 w-4" strokeWidth={1.5} /> View source
              </a>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

const CATS: ('All' | ProjectCategory)[] = ['All', 'RF', 'FPGA', 'Signal Processing', 'Embedded', 'Software']

function Portfolio({ anchor }: { anchor?: string }) {
  const [cat, setCat] = useState<(typeof CATS)[number]>('All')
  const [open, setOpen] = useState<Project | null>(null)
  const cats = CATS.filter((c) => c === 'All' || projects.projects.some((p) => p.category === c))
  const list = useMemo(() => projects.projects.filter((p) => cat === 'All' || p.category === cat), [cat])

  useEffect(() => {
    const p = projects.projects.find((x) => x.id === anchor)
    if (p) setOpen(p)
  }, [anchor])

  return (
    <section id="portfolio" className="scroll-mt-24 pt-28">
      <SectionHeader eyebrow="Portfolio" title="RF, FPGA & systems." lede="Antennas, RTL and signal chains — each with specs, block diagrams and source." />
      <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`relative shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${cat === c ? 'text-obsidian' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--color-hairline)] hover:text-ink'}`}
          >
            {cat === c && <motion.span layoutId="proj-filter" transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{c}</span>
          </button>
        ))}
      </div>
      <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {list.map((p) => (
            <motion.button
              layout
              key={p.id}
              id={p.id}
              type="button"
              onClick={() => setOpen(p)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={spring}
              whileHover={{ y: -4 }}
              className="surface group flex min-h-[220px] flex-col rounded-[24px] p-6 text-left"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-signal">{p.category}</span>
                <span className="text-[12px] text-ink-3">
                  <Txt>{p.year.includes('TODO') ? '' : p.year}</Txt>
                </span>
              </div>
              <h3 className="mt-3 text-[20px] font-semibold leading-tight tracking-tight">{p.title}</h3>
              <p className="mt-2 flex-1 text-[14px] leading-relaxed text-ink-2">{p.summary}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-ink-2">
                    {t}
                  </span>
                ))}
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </motion.div>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={open?.title ?? 'Project'}>
        {open && (
          <div className="px-6 pt-4 sm:px-10">
            <p className="text-[13px] font-medium text-signal">{open.category}</p>
            <h3 className="mt-1 text-[clamp(1.6rem,4vw,2.25rem)] font-semibold tracking-tight">{open.title}</h3>
            <p className="mt-2 text-[16px] leading-relaxed text-ink-2">{open.summary}</p>
            <p className="eyebrow mt-8 mb-3">Block diagram</p>
            <BlockDiagram blocks={open.blocks} />
            <p className="eyebrow mt-8 mb-1">Overview</p>
            <p className="text-[15px] leading-relaxed text-ink-2">
              <Txt>{open.description}</Txt>
            </p>
            <p className="eyebrow mt-8 mb-1">Specifications</p>
            <SpecList rows={open.specs} />
            {open.github && (
              <a href={open.github} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-obsidian">
                <FolderGit2 className="h-4 w-4" strokeWidth={1.5} /> View on GitHub
              </a>
            )}
          </div>
        )}
      </Sheet>
    </section>
  )
}

function Stack() {
  const [open, setOpen] = useState<string | null>(profile.skills[0]?.id ?? null)
  return (
    <section id="stack" className="scroll-mt-24 pt-28">
      <SectionHeader eyebrow="Career & technical stack" title="Specifications." />
      <Reveal>
        <div className="surface overflow-hidden rounded-[28px]">
          {profile.skills.map((g) => {
            const isOpen = open === g.id
            return (
              <div key={g.id} className="border-b border-hairline last:border-0">
                <button type="button" onClick={() => setOpen(isOpen ? null : g.id)} aria-expanded={isOpen} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left sm:px-8">
                  <span>
                    <span className="block text-[18px] font-semibold tracking-tight">{g.title}</span>
                    <span className="block text-[13px] text-ink-3">{g.summary}</span>
                  </span>
                  <motion.span animate={{ rotate: isOpen ? 180 : 0 }} transition={spring}>
                    <ChevronDown className="h-5 w-5 text-ink-2" strokeWidth={1.5} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
                      <div className="px-6 pb-5 sm:px-8">
                        <SpecList rows={g.items.map((i) => ({ label: i.name, value: i.detail }))} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )
          })}
        </div>
      </Reveal>
      <Reveal>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {profile.cvUrl ? (
            <a href={mediaSrc(profile.cvUrl)} download className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-obsidian">
              <Download className="h-4 w-4" strokeWidth={2} /> Download CV (PDF)
            </a>
          ) : (
            <span className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-medium text-ink-3 shadow-[inset_0_0_0_1px_var(--color-hairline)]" title="Set cvUrl in src/data/profile.json">
              <Download className="h-4 w-4" strokeWidth={1.5} /> CV coming soon
            </span>
          )}
          <a href={profile.contact.linkedin} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-medium text-ink shadow-[inset_0_0_0_1px_var(--color-hairline-strong)]">
            LinkedIn ↗
          </a>
        </div>
      </Reveal>
    </section>
  )
}

export function Engineering({ anchor }: { anchor?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-dock pt-28 sm:px-6">
      <SectionHeader eyebrow="Engineering" title="Built to measure." lede={profile.bio.split(' TODO')[0]} />
      <HygieneHero />
      <Portfolio anchor={anchor} />
      <Stack />
    </div>
  )
}
