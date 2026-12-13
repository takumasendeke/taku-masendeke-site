import { ArrowDown, ArrowUp } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Fade, Rule, SectionHead } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { isTodo, profile, wiki, type SportRecord } from '../data'
import { scrollToId, useLenis } from '../lib/lenis'
import { lux, roman } from '../lib/motion'
import { renderWikiText } from '../lib/wikiText'

const INDEX = [...wiki.chapters.map((c, i) => ({ id: c.id, n: roman(i + 1), title: c.title })), { id: 'athletics', n: roman(wiki.chapters.length + 1), title: 'Athletics & Teams' }]

function useActive(ids: string[]) {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id)
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [ids])
  return active
}

function ChapterIndex() {
  const lenis = useLenis()
  const active = useActive(useMemo(() => INDEX.map((i) => i.id), []))
  return (
    <nav aria-label="Chapters" className="sticky top-24 hidden self-start lg:block">
      <p className="label mb-4">Chapter index</p>
      <ol className="border-t border-hairline">
        {INDEX.map((c) => {
          const on = active === c.id
          return (
            <li key={c.id} className="relative border-b border-hairline">
              {on && <motion.span layoutId="chapter-mark" transition={lux(0.8)} className="absolute inset-y-0 -left-px w-px bg-gold" />}
              <button type="button" onClick={() => scrollToId(lenis, c.id)} className="grid w-full grid-cols-[2.5rem_1fr] py-3 pl-4 text-left">
                <span className={`mono text-[11px] ${on ? 'text-gold' : 'text-rhodium-2'}`}>{c.n}</span>
                <span className={`text-[13px] transition-colors duration-500 ${on ? 'text-ivory' : 'text-rhodium'}`}>{c.title}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Dossier() {
  return (
    <aside className="border border-hairline-2">
      <div className="flex items-baseline justify-between border-b border-hairline-2 bg-slate px-5 py-4">
        <span className="label !text-ivory">Dossier</span>
        <span className="mono text-[10px] text-gold">TAM/001</span>
      </div>
      <dl>
        {profile.infobox.map((r) => (
          <div key={r.label} className="grid grid-cols-[7.5rem_1fr] gap-4 border-b border-hairline px-5 py-3.5 text-[13px] last:border-b-0">
            <dt className="label !text-[10px] self-center">{r.label}</dt>
            <dd className="text-ivory">
              <Txt>{r.value}</Txt>
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}

function Chapter({ c, i, open, onToggle }: { c: (typeof wiki.chapters)[number]; i: number; open: boolean; onToggle: () => void }) {
  return (
    <section id={c.id} className="scroll-mt-24 border-b border-hairline">
      <button type="button" onClick={onToggle} aria-expanded={open} className="group grid w-full grid-cols-[3.5rem_1fr_auto] items-baseline gap-4 py-8 text-left md:grid-cols-[5rem_1fr_auto_2rem]">
        <span className="serif text-[28px] text-gold">{roman(i + 1)}.</span>
        <span className="serif text-[clamp(2rem,3.6vw,3.25rem)] transition-colors duration-500 group-hover:text-steel">{c.title}</span>
        <span className="mono hidden text-[11px] text-rhodium md:block">
          <Txt>{c.period}</Txt>
        </span>
        <span className="relative h-3 w-3 self-center" aria-hidden>
          <span className="absolute left-0 top-1/2 h-px w-3 bg-ivory" />
          <motion.span className="absolute left-1/2 top-0 h-3 w-px bg-ivory" animate={{ scaleY: open ? 0 : 1 }} transition={lux(0.6)} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={lux(0.9)} className="overflow-hidden">
            <div className="pb-12 md:pl-[5rem]">
              <p className="serif text-[clamp(1.4rem,2.2vw,1.85rem)] italic leading-snug text-steel">
                <Txt>{c.lede}</Txt>
              </p>
              {c.body.map((p, k) => (
                <p key={k} className="mt-6 max-w-[68ch] text-[16px] leading-[1.85] text-rhodium">
                  {renderWikiText(p)}
                </p>
              ))}
              {c.facts && (
                <dl className="mt-10 grid border-t border-hairline sm:grid-cols-3">
                  {c.facts.map((f) => (
                    <div key={f.label} className="border-b border-hairline py-4 sm:border-r sm:pr-4 sm:last:border-r-0 sm:[&:not(:first-child)]:pl-4">
                      <dt className="label !text-[10px]">{f.label}</dt>
                      <dd className="mt-1.5 text-[14px] text-ivory">
                        <Txt>{f.value}</Txt>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

type SortKey = 'ageRange' | 'sport' | 'team' | 'institution' | 'role' | 'years'
const COLS: { key: SortKey; label: string }[] = [
  { key: 'ageRange', label: 'Ages' },
  { key: 'sport', label: 'Sport' },
  { key: 'team', label: 'Team' },
  { key: 'institution', label: 'Institution' },
  { key: 'role', label: 'Position / milestone' },
  { key: 'years', label: 'Years' },
]
const STAGES: SportRecord['stage'][] = ['Pre-School', 'Primary School', 'High School', 'University', 'Adult']

function Ledger() {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'ageRange', dir: 1 })
  const rows = useMemo(() => {
    const v = (r: SportRecord) => (sort.key === 'ageRange' ? String(parseInt(r.ageRange)).padStart(3, '0') : isTodo(r[sort.key]) ? '~' : r[sort.key].toLowerCase())
    return [...wiki.athletics].sort((a, b) => v(a).localeCompare(v(b)) * sort.dir)
  }, [sort])

  return (
    <section id="athletics" className="scroll-mt-24 pt-20">
      <div className="flex items-baseline gap-4">
        <span className="serif text-[28px] text-gold">{roman(wiki.chapters.length + 1)}.</span>
        <h3 className="serif text-[clamp(2rem,3.6vw,3.25rem)]">Athletics & Teams Ledger</h3>
      </div>
      <p className="mt-4 max-w-xl text-[14px] text-rhodium">Every sport played, by age bracket and the team represented. Select a column to sort.</p>

      <div className="mt-10 overflow-x-auto border-t border-hairline-2" data-lenis-prevent-horizontal>
        <table className="w-full min-w-[760px] text-left">
          <thead>
            <tr className="border-b border-hairline-2">
              <th className="label !text-[10px] w-16 py-3 font-medium">No.</th>
              {COLS.map((c) => (
                <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className="py-3 pr-4 font-medium">
                  <button type="button" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? (-s.dir as 1 | -1) : 1 }))} className={`label !text-[10px] inline-flex items-center gap-1.5 ${sort.key === c.key ? '!text-ivory' : ''}`}>
                    {c.label}
                    {sort.key === c.key && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" strokeWidth={1.25} /> : <ArrowDown className="h-3 w-3" strokeWidth={1.25} />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <motion.tr layout key={`${r.stage}-${r.ageRange}-${r.sport}`} transition={lux(0.6)} className="border-b border-hairline text-[13px]">
                <td className="mono py-4 text-[11px] text-gold">{String(i + 1).padStart(2, '0')}</td>
                <td className="mono py-4 pr-4 text-steel">{r.ageRange}</td>
                <td className="py-4 pr-4 text-ivory">
                  <Txt>{r.sport}</Txt>
                </td>
                <td className="py-4 pr-4 text-rhodium">
                  <Txt>{r.team}</Txt>
                </td>
                <td className="py-4 pr-4 text-rhodium">
                  <Txt>{r.institution}</Txt>
                </td>
                <td className="py-4 pr-4 text-rhodium">
                  <Txt>{r.highlight && !isTodo(r.role) ? `${r.role} — ${r.highlight}` : r.role}</Txt>
                </td>
                <td className="mono py-4 text-[12px] text-rhodium">
                  <Txt>{r.years}</Txt>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Age scale */}
      <div className="mt-10">
        <p className="label mb-4">Timeline by age</p>
        <div className="relative h-16 border-b border-hairline">
          {wiki.athletics.map((a, i) => {
            const [lo, hi] = a.ageRange.replace('+', '–30').split('–').map(Number)
            const L = ((lo - 3) / 27) * 100
            const W = Math.max(2, ((hi - lo) / 27) * 100)
            return (
              <motion.span
                key={i}
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={lux(1.4, i * 0.1)}
                className="absolute h-px origin-left bg-gold"
                style={{ left: `${L}%`, width: `${Math.min(W, 100 - L)}%`, top: 14 + (i % 3) * 12 }}
                title={`${STAGES.includes(a.stage) ? a.stage : ''} · ${a.ageRange}`}
              />
            )
          })}
        </div>
        <div className="relative mt-2 h-4">
          {[3, 6, 13, 18, 22, 30].map((age) => (
            <span key={age} className="mono absolute -translate-x-1/2 text-[10px] text-rhodium-2" style={{ left: `${((age - 3) / 27) * 100}%` }}>
              {age === 30 ? '30+' : age}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Archive({ anchor }: { anchor?: string }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set([wiki.chapters[0].id]))
  useEffect(() => {
    // Deep links (from search or the menu) open the chapter they point at.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (anchor && wiki.chapters.some((c) => c.id === anchor)) setOpen((s) => new Set(s).add(anchor))
  }, [anchor])
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <section className="border-b border-hairline py-28 md:py-40">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="archive" index="02" label="Personal Encyclopaedia" title="The Archive" />

        <div className="mt-20 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-20">
          <Fade>
            <p className="serif text-[clamp(1.6rem,2.6vw,2.35rem)] leading-[1.35] text-ivory">{renderWikiText(wiki.summary)}</p>
          </Fade>
          <Fade delay={0.1}>
            <Dossier />
          </Fade>
        </div>

        <div className="mt-28 grid grid-cols-[minmax(0,1fr)] gap-16 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20">
          <ChapterIndex />
          <div>
            <Rule />
            {wiki.chapters.map((c, i) => (
              <Chapter key={c.id} c={c} i={i} open={open.has(c.id)} onToggle={() => toggle(c.id)} />
            ))}
            <Ledger />
          </div>
        </div>
      </div>
    </section>
  )
}
