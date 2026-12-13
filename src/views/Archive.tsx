import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Glass } from '../components/Glass'
import { Txt } from '../components/Txt'
import { isTodo, profile, wiki, type SportRecord } from '../data'
import { spring } from '../lib/motion'
import { renderWikiText } from '../lib/wikiText'

const TOC = [
  { id: 'summary', title: 'Summary' },
  ...wiki.chapters.map((c) => ({ id: c.id, title: c.title })),
  { id: 'athletics', title: 'Athletics & Teams' },
]

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [ids])
  return active
}

function TableOfContents() {
  const active = useActiveSection(useMemo(() => TOC.map((t) => t.id), []))
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 380, damping: 30 })
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <>
      {/* Desktop: sticky sidebar */}
      <nav aria-label="Contents" className="sticky top-24 hidden self-start lg:block">
        <p className="eyebrow mb-3">Contents</p>
        <div className="relative pl-4">
          <span className="absolute inset-y-0 left-0 w-px bg-hairline" />
          <motion.span className="absolute left-0 top-0 w-px origin-top bg-ink" style={{ scaleY: progress, height: '100%' }} />
          <ol className="space-y-1">
            {TOC.map((t, i) => (
              <li key={t.id}>
                <button type="button" onClick={() => jump(t.id)} className={`block py-1 text-left text-[13px] transition-colors ${active === t.id ? 'font-medium text-ink' : 'text-ink-3 hover:text-ink-2'}`}>
                  <span className="mr-2 tabular-nums text-ink-3">{i}</span>
                  {t.title}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </nav>

      {/* Mobile: floating glass pill */}
      <div className="sticky top-16 z-30 -mx-1 mb-6 lg:hidden">
        <Glass displacement={0} className="flex gap-1 overflow-x-auto rounded-full p-1 no-scrollbar">
          {TOC.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => jump(t.id)}
              className={`relative shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium ${active === t.id ? 'text-ink' : 'text-ink-3'}`}
            >
              {active === t.id && <motion.span layoutId="toc-pill" transition={spring} className="absolute inset-0 rounded-full bg-white/[0.12]" />}
              <span className="relative">{t.title.split(' & ')[0]}</span>
            </button>
          ))}
        </Glass>
      </div>
    </>
  )
}

function Infobox() {
  return (
    <aside className="mb-8 w-full lg:float-right lg:mb-6 lg:ml-8 lg:w-[300px]">
      <Glass displacement={0} className="overflow-hidden rounded-[22px]">
        <div className="flex aspect-[3/1] items-end lg:aspect-[4/3] bg-[radial-gradient(100%_80%_at_30%_20%,#1c2330,#0a0c10_70%)] p-5">
          <span className="text-[44px] font-semibold tracking-tight text-white/80">TAM</span>
        </div>
        <div className="p-5">
          <p className="text-[17px] font-semibold">{profile.name}</p>
          <p className="text-[13px] text-ink-3">{profile.title}</p>
          <dl className="mt-4 divide-y divide-hairline text-[13px]">
            {profile.infobox.map((r) => (
              <div key={r.label} className="grid grid-cols-[88px_1fr] gap-3 py-2">
                <dt className="font-medium text-ink-3">{r.label}</dt>
                <dd>
                  <Txt>{r.value}</Txt>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </Glass>
    </aside>
  )
}

function Chapter({ c, index }: { c: (typeof wiki.chapters)[number]; index: number }) {
  const [open, setOpen] = useState(true)
  return (
    <section id={c.id} className="scroll-mt-28 border-t border-hairline pt-8 pb-4 [display:flow-root]">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start justify-between gap-4 text-left">
        <span>
          <span className="text-[12px] tabular-nums text-ink-3">
            {index + 1} · <Txt>{c.period}</Txt>
          </span>
          <span className="mt-1 block text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-tight">{c.title}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="mt-6">
          <ChevronDown className="h-5 w-5 text-ink-3" strokeWidth={1.5} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="overflow-hidden">
            <p className="mt-3 text-[18px] font-medium leading-relaxed text-ink">
              <Txt>{c.lede}</Txt>
            </p>
            {c.body.map((p, i) => (
              <p key={i} className="mt-4 text-[16px] leading-[1.75] text-ink-2">
                {renderWikiText(p)}
              </p>
            ))}
            {c.facts && (
              <dl className="mt-6 flex flex-wrap gap-2">
                {c.facts.map((f) => (
                  <div key={f.label} className="rounded-xl bg-white/[0.04] px-3 py-2 text-[12px] shadow-[inset_0_0_0_1px_var(--color-hairline)]">
                    <dt className="text-ink-3">{f.label}</dt>
                    <dd className="font-medium text-ink">
                      <Txt>{f.value}</Txt>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

const STAGES: ('All' | SportRecord['stage'])[] = ['All', 'Pre-School', 'Primary School', 'High School', 'University', 'Adult']

function Athletics() {
  const [stage, setStage] = useState<(typeof STAGES)[number]>('All')
  const rows = wiki.athletics.filter((a) => stage === 'All' || a.stage === stage)
  const stages = STAGES.filter((s) => s === 'All' || wiki.athletics.some((a) => a.stage === s))
  return (
    <section id="athletics" className="clear-both scroll-mt-28 border-t border-hairline pt-8">
      <p className="text-[12px] text-ink-3">{wiki.chapters.length + 1}</p>
      <h2 className="mt-1 text-[clamp(1.5rem,3vw,2rem)] font-semibold tracking-tight">Athletics & Teams</h2>
      <p className="mt-2 text-[15px] text-ink-2">Every sport played, by age, school and team represented.</p>

      {/* Age timeline */}
      <div className="relative mt-8 h-14">
        <span className="absolute inset-x-0 top-6 h-px bg-hairline-strong" />
        {wiki.athletics.map((a, i) => {
          const [lo, hi] = a.ageRange.replace('+', '–30').split('–').map(Number)
          const left = Math.max(0, ((lo - 3) / 27) * 100)
          const width = Math.max(4, (((hi || lo + 1) - lo) / 27) * 100)
          const on = stage === 'All' || a.stage === stage
          return (
            <motion.span
              key={i}
              animate={{ opacity: on ? 1 : 0.2 }}
              className="absolute h-2 rounded-full bg-signal"
              style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, top: 15 + (i % 2) * 9 }}
              title={`${isTodo(a.sport) ? 'Sport to add' : a.sport} · ages ${a.ageRange}`}
            />
          )
        })}
        {[3, 6, 13, 18, 22, 30].map((age) => (
          <span key={age} className="absolute top-9 -translate-x-1/2 text-[11px] tabular-nums text-ink-3" style={{ left: `${((age - 3) / 27) * 100}%` }}>
            {age === 30 ? '' : age}
          </span>
        ))}
      </div>

      <div className="-mx-4 mt-4 mb-4 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0">
        {stages.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStage(s)}
            className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium ${stage === s ? 'text-obsidian' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--color-hairline)]'}`}
          >
            {stage === s && <motion.span layoutId="ath-filter" transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
            <span className="relative">{s}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl shadow-[inset_0_0_0_1px_var(--color-hairline)]">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="text-ink-3">
            <tr className="border-b border-hairline">
              {['Sport', 'Ages', 'Years', 'Team', 'Institution', 'Role'].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <AnimatePresence initial={false}>
              {rows.map((a) => (
                <motion.tr key={`${a.stage}-${a.sport}-${a.ageRange}`} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="border-b border-hairline last:border-0">
                  <td className="px-4 py-3 font-medium text-ink"><Txt>{a.sport}</Txt></td>
                  <td className="px-4 py-3 tabular-nums text-ink-2">{a.ageRange}</td>
                  <td className="px-4 py-3 text-ink-2"><Txt>{a.years}</Txt></td>
                  <td className="px-4 py-3 text-ink-2"><Txt>{a.team}</Txt></td>
                  <td className="px-4 py-3 text-ink-2"><Txt>{a.institution}</Txt></td>
                  <td className="px-4 py-3 text-ink-2"><Txt>{a.role}</Txt></td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function Archive() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-dock pt-28 sm:px-6">
      <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
        <TableOfContents />
        <article>
          <header className="border-b border-hairline pb-6">
            <p className="eyebrow">The Archive</p>
            <h1 className="display mt-3 text-[clamp(2.25rem,6vw,4rem)]">{wiki.title}</h1>
            <p className="mt-2 text-[13px] text-ink-3">From the personal archive of {profile.shortName}</p>
          </header>
          <section id="summary" className="scroll-mt-28 pt-8 pb-6">
            <Infobox />
            <p className="text-[18px] leading-[1.7] text-ink">{renderWikiText(wiki.summary)}</p>
          </section>
          <div>
            {wiki.chapters.map((c, i) => (
              <Chapter key={c.id} c={c} index={i} />
            ))}
            <Athletics />
          </div>
        </article>
      </div>
    </div>
  )
}
