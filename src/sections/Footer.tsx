import { ArrowUpRight } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { pill, Roll } from '../components/Roll'
import { contactUrl, profile } from '../data'
import { SPECTRUM } from '../poster/palette'
import type { Mode } from '../lib/useHashRoute'

/** Dark closing panel: one big invitation, then the index. Rises into place as it arrives. */
export function Footer({ mode, onNavigate, onTop }: { mode: Mode; onNavigate: (m: Mode, anchor?: string) => void; onTop: () => void }) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const y = useTransform(scrollYProgress, [0, 1], ['18%', '0%'])
  const links: [string, Mode, string?][] = [
    ['Career', 'engineer', 'calibre'],
    ['Education', 'engineer', 'education'],
    ['Sport', 'life', 'sport'],
    ['Life story', 'life', 'archive'],
    ['Stream', 'life', 'stream'],
    ['Worldview', 'worldview'],
  ]
  // On Worldview the closing panel takes the page's wide face and its colours.
  const vivid = mode === 'worldview'

  return (
    <footer ref={ref} className="relative z-10 bg-canvas p-2 md:p-3 print:hidden">
      <div className="overflow-hidden rounded-[2rem] bg-night text-white md:rounded-[3rem]">
        <motion.div style={{ y }} className="mx-auto max-w-[1600px] px-6 pt-24 pb-10 md:px-12 md:pt-36">
          <p className="label flex items-center gap-3 !text-white/60">
            {vivid ? (
              <span aria-hidden className="flex gap-1">
                {SPECTRUM.map((c) => (
                  <span key={c} className={`h-2 w-2 rounded-full ${c}`} />
                ))}
              </span>
            ) : (
              <span className="h-2 w-2 rounded-full bg-accent" />
            )}{' '}
            Correspondence
          </p>
          <a href={contactUrl} target="_blank" rel="noreferrer" data-cursor="Say hi" className="group mt-8 block">
            <span className={`block transition-colors duration-700 ${vivid ? 'wide text-[clamp(2.75rem,8.6vw,8.75rem)] group-hover:text-vivid-amber' : 'serif text-[clamp(3.5rem,11vw,11rem)] group-hover:text-accent'}`}>
              Let’s talk
              <ArrowUpRight className="ml-[0.1em] inline h-[0.7em] w-[0.7em] align-baseline transition-transform duration-700 ease-lux group-hover:rotate-45" strokeWidth={1.25} />
            </span>
          </a>
          {mode === 'engineer' && profile.seeking && <p className="mt-8 max-w-[44ch] text-balance text-[clamp(1.05rem,1.45vw,1.4rem)] leading-[1.6] text-white/60">{profile.seeking}</p>}

          <div className="mt-20 grid gap-10 border-t border-white/10 pt-10 sm:grid-cols-3">
            <div>
              <p className="label mb-5 !text-white/60">Sections</p>
              <ul className="flex flex-wrap gap-2">
                {links.map(([t, m, a]) => (
                  <li key={t}>
                    <button type="button" onClick={() => onNavigate(m, a)} className="group rounded-full border border-white/15 px-4 py-2 text-[12px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 hover:border-white hover:bg-white hover:text-night">
                      <Roll>{t}</Roll>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label mb-5 !text-white/60">Elsewhere</p>
              <ul className="space-y-2 text-[15px] text-white/70">
                <li>{profile.location}</li>
                {profile.contact.email && (
                  <li>
                    <a href={`mailto:${profile.contact.email}`} className="link-draw hover:text-white">
                      {profile.contact.email}
                    </a>
                  </li>
                )}
                <li>
                  <a href={profile.contact.linkedin} target="_blank" rel="noreferrer" className="link-draw hover:text-white">
                    LinkedIn
                  </a>
                </li>
                {profile.contact.github && (
                  <li>
                    <a href={profile.contact.github} target="_blank" rel="noreferrer" className="link-draw hover:text-white">
                      GitHub
                    </a>
                  </li>
                )}
              </ul>
            </div>
            <div className="sm:text-right">
              <button type="button" onClick={onTop} className={`${pill()} !border-white/15 !bg-transparent !text-white hover:!border-white`}>
                <Roll>Back to top</Roll>
              </button>
            </div>
          </div>

          <div className="mt-24 flex items-end justify-between gap-6">
            <p className="font-display text-[clamp(2.5rem,12vw,12rem)] leading-[0.8] font-semibold tracking-[-0.06em] text-white/[0.06] select-none" aria-hidden>
              MASENDEKE
            </p>
          </div>
          <div className="mt-6 flex justify-between text-white/60">
            <span className="mono text-[12px]">© {new Date().getFullYear()} T. A. MASENDEKE</span>
            <span className="mono text-[12px]">CAPE TOWN</span>
          </div>
        </motion.div>
      </div>
    </footer>
  )
}
