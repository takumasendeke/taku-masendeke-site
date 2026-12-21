import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { Corners } from '../components/Marks'
import { Photo } from '../components/Photo'
import { Fade, Rule, SectionHead } from '../components/Reveal'
import { Txt } from '../components/Txt'
import { profile, wiki } from '../data'
import { BANDS, fill } from '../life/palette'
import { scrollToId, useLenis } from '../lib/lenis'
import { lux, roman } from '../lib/motion'
import { renderWikiText } from '../lib/wikiText'

const INDEX = wiki.chapters.map((c, i) => ({ id: c.id, n: roman(i + 1), title: c.title }))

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
      <ol className="border-t border-line">
        {INDEX.map((c, k) => {
          const on = active === c.id
          return (
            <li key={c.id} className="relative border-b border-line">
              {on && <motion.span layoutId="chapter-mark" transition={lux(0.8)} className={`absolute inset-y-1 -left-[2px] w-[3px] rounded-full ${fill(k)}`} />}
              <button type="button" onClick={() => scrollToId(lenis, c.id)} className="grid w-full grid-cols-[2.5rem_1fr] py-3 pl-4 text-left">
                <span className={`mono text-[11px] ${on ? 'text-accent' : 'text-faint'}`}>{c.n}</span>
                <span className={`text-[13px] transition-colors duration-500 ${on ? 'text-fg' : 'text-muted'}`}>{c.title}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** The infobox as an open sheet on the page: hairlines and corner crosses, no box. */
function Dossier() {
  return (
    <aside>
      <div className="flex items-baseline justify-between pb-4">
        <span className="label !text-fg">Dossier</span>
        <span className="mono text-[10px] text-accent">TAKU/001</span>
      </div>
      <dl className="relative border-y border-line-2">
        <Corners />
        {profile.infobox.map((r) => (
          <div key={r.label} className="grid grid-cols-[7.5rem_1fr] gap-4 border-b border-line py-3.5 text-[13px] last:border-b-0">
            <dt className="label !text-[10px] self-center">{r.label}</dt>
            <dd className="text-fg">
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
    <section id={c.id} className="scroll-mt-24 border-b border-line">
      <button type="button" onClick={onToggle} aria-expanded={open} className="group grid w-full grid-cols-[3.5rem_1fr_auto] items-baseline gap-4 py-8 text-left md:grid-cols-[5rem_1fr_auto_2rem]">
        <span className={`wide flex h-11 w-11 items-center justify-center self-center rounded-full text-[14px] tracking-normal text-life-ink md:h-14 md:w-14 md:text-[16px] ${fill(i)}`}>{roman(i + 1)}</span>
        <span className="flex items-center gap-4 md:gap-6">
          {c.logo && <Photo path={c.logo} alt="" width={64} height={64} className="h-12 w-12 shrink-0 rounded-xl bg-white object-contain p-1 md:h-16 md:w-16 md:rounded-2xl md:p-1.5" />}
          <span className="wide text-[clamp(1.45rem,2.9vw,2.75rem)] transition-colors duration-500 group-hover:text-fg-soft">{c.title}</span>
        </span>
        <span className="mono hidden text-[11px] text-muted md:block">
          <Txt>{c.period}</Txt>
        </span>
        <span className="relative h-3 w-3 self-center" aria-hidden>
          <span className="absolute left-0 top-1/2 h-px w-3 bg-fg" />
          <motion.span className="absolute left-1/2 top-0 h-3 w-px bg-fg" animate={{ scaleY: open ? 0 : 1 }} transition={lux(0.6)} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={lux(0.9)} className="overflow-hidden">
            <div className="pb-12 md:pl-[5rem]">
              <p className="serif text-[clamp(1.4rem,2.2vw,1.85rem)] italic leading-snug text-fg-soft">
                <Txt>{c.lede}</Txt>
              </p>
              {c.body.map((p, k) => (
                <p key={k} className="mt-6 max-w-[68ch] text-[16px] leading-[1.85] text-muted">
                  {renderWikiText(p)}
                </p>
              ))}
              {c.facts && (
                <dl className="mt-10 grid border-t border-line sm:grid-cols-3">
                  {c.facts.map((f) => (
                    <div key={f.label} className="border-b border-line py-4 sm:border-r sm:pr-4 sm:last:border-r-0 sm:[&:not(:first-child)]:pl-4">
                      <dt className="label !text-[10px]">{f.label}</dt>
                      <dd className="mt-1.5 text-[14px] text-fg">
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
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="archive" index="02" label="Life story" title="The Archive" segment="story" bands={BANDS.story} wide />

        <div className="mt-rhythm-2 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-20">
          <Fade>
            <p className="serif text-[clamp(1.6rem,2.6vw,2.35rem)] leading-[1.35] text-fg">{renderWikiText(wiki.summary)}</p>
          </Fade>
          <Fade delay={0.1}>
            <Dossier />
          </Fade>
        </div>

        <div className="mt-rhythm-2 grid grid-cols-[minmax(0,1fr)] gap-rhythm lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-20">
          <ChapterIndex />
          <div>
            <Rule />
            {wiki.chapters.map((c, i) => (
              <Chapter key={c.id} c={c} i={i} open={open.has(c.id)} onToggle={() => toggle(c.id)} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
