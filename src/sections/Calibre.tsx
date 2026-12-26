import { ArrowUpRight } from 'lucide-react'
import { useRef } from 'react'
import { CvPill } from '../components/CvPill'
import { Loops } from '../components/Loops'
import { LogoBand } from '../components/LogoBand'
import { BleedRule } from '../components/Marks'
import { Photo } from '../components/Photo'
import { ProjectArt } from '../components/ProjectArt'
import { Fade, MaskText, SectionHead } from '../components/Reveal'
import { profile, projects } from '../data'
import { pad } from '../lib/motion'
import { follow, hrefOf, type Mode } from '../lib/useHashRoute'

type Go = { onNavigate: (m: Mode, anchor?: string) => void }

/* --------------------------- Projects --------------------------- */

/** The four RF projects as tiles, each a link to its own page (ProjectPage.tsx). */
function Monograph({ onNavigate }: Go) {
  const open = (id: string) => {
    // This stop in the history becomes the tile itself, so Back from the project's page returns to it.
    history.replaceState(history.state, '', hrefOf('engineer', `tile-${id}`))
    onNavigate('engineer', `project-${id}`)
  }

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
          <p className="max-w-xl text-[15px] leading-[1.8] text-muted">An antenna designed in Feko and three RF design tools: impedance matching, transmission lines and radio coverage. Open one to see how it works.</p>
        </Fade>
      </div>

      <ol className="mt-rhythm grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-14 md:grid-cols-2 print:grid-cols-2 print:gap-y-rhythm">
        {projects.projects.map((p, i) => (
          <li key={p.id} id={`tile-${p.id}`} className="scroll-mt-24 md:[&:nth-child(even)]:translate-y-16 print:translate-y-0!">
            <a href={hrefOf('engineer', `project-${p.id}`)} onClick={follow(() => open(p.id))} data-cursor="Open" className="group block">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-[1.75rem] bg-surface md:rounded-[2rem] print:hidden">
                <span className="block h-full w-full transition-transform duration-[1.2s] ease-lux group-hover:scale-[1.06]">
                  {p.cover ? <Photo path={p.cover} alt="" className="h-full w-full object-cover" /> : <ProjectArt category={p.category} art={p.art} seed={i + 1} />}
                </span>
                <span className="absolute left-5 top-5 flex gap-2">
                  {p.stack.map((t) => (
                    <span key={t} className="rounded-full bg-canvas/90 px-3 py-1.5 text-[12px] font-medium tracking-[0.06em] text-fg uppercase">
                      {t}
                    </span>
                  ))}
                  {p.year && <span className="mono rounded-full bg-canvas/90 px-3 py-1.5 text-[12px] text-fg">{p.year}</span>}
                </span>
                <span className="mono absolute right-6 bottom-4 text-[clamp(3rem,6vw,5rem)] leading-none font-medium text-white/85">{pad(i + 1)}</span>
              </span>
              <span className="mt-5 flex items-start justify-between gap-6 print:mt-0">
                <span>
                  <span className="serif block text-[clamp(1.75rem,2.6vw,2.5rem)]">{p.title}</span>
                  <span className="mt-2 block max-w-md text-[14px] leading-relaxed text-muted">{p.summary}</span>
                </span>
                <span className="mt-1 flex h-11 w-11 shrink-0 print:hidden items-center justify-center rounded-full border border-line-2 transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-500 group-hover:rotate-45" strokeWidth={1.5} />
                </span>
              </span>
              <span className="mono mt-3 block text-[12px] text-faint">{p.specs[0]?.value}</span>
              {/* On paper the art is gone with its chips, and a link is only as good as its address. */}
              <span className="mt-1 hidden text-[12px] text-fg print:block">
                {[...p.stack, p.year].filter(Boolean).join(', ')}
                <br />
                {location.host + hrefOf('engineer', `project-${p.id}`)}
              </span>
            </a>
          </li>
        ))}
      </ol>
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

      <div className="mt-rhythm grid grid-cols-[minmax(0,1fr)] gap-x-24 gap-y-14 lg:grid-cols-2 print:grid-cols-2 print:gap-x-10">
        {certs.length > 0 && (
          <div>
            <p className="label">Certifications</p>
            <ul className="mt-5 border-t border-line">
              {certs.map((c, i) => (
                <li key={c.name}>
                  <Fade delay={0.04 * i} className="border-b border-line py-5 print:py-2.5">
                    <div className="flex items-baseline justify-between gap-6">
                      <p className="text-[16px] text-fg">{c.name}</p>
                      {c.year && <span className="mono shrink-0 text-[12px] text-faint">{c.year}</span>}
                    </div>
                    {(c.issuer || c.detail) && (
                      <p className="mt-1 text-[13px] leading-relaxed text-muted">
                        {c.issuer}
                        {c.issuer && c.detail ? ' — ' : ''}
                        {c.detail}
                      </p>
                    )}
                    {c.modules && (
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {c.modules.map((m) => (
                          <li key={m.label} className="rounded-full border border-line-2 px-3 py-1 text-[12px] text-fg">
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
                  <Fade delay={0.04 * i} className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)] gap-4 border-b border-line py-5 print:py-2.5">
                    <span className="mono pt-0.5 text-[12px] text-faint">{a.year || '—'}</span>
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
        <CvPill />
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
                <span className="mono text-[12px] text-accent">{pad(i + 1)}</span>
                <p className="serif mt-3 text-[clamp(2.25rem,3.6vw,3.5rem)] print:text-[18px]">{g.title}</p>
                <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-muted">{g.summary}</p>
              </Fade>
              <dl data-loop-avoid className="grid self-start sm:grid-cols-2 sm:gap-x-10">
                {g.items.map((it, k) => (
                  <Fade key={it.name} delay={0.05 * k} className="border-t border-line py-5">
                    <dt className="flex items-baseline gap-3 text-[15px] text-fg">
                      <span className="mono text-[12px] text-faint">
                        {pad(i + 1)}.{k + 1}
                      </span>
                      {it.name}
                    </dt>
                    <dd className="mt-1.5 text-[13px] leading-relaxed text-muted">{it.detail}</dd>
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

export function Calibre({ onNavigate }: Go) {
  return (
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <SectionHead id="calibre" index="01" label="RF engineering" title="Career" segment="career" />
        <Monograph onNavigate={onNavigate} />
        <Record />
      </div>
      <Disciplines />
    </section>
  )
}
