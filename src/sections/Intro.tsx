import { ArrowDownRight } from 'lucide-react'
import { Fade } from '../components/Reveal'
import { pill, Roll } from '../components/Roll'
import { ScrollWords } from '../components/ScrollWords'
import { profile } from '../data'
import type { Mode } from '../lib/useHashRoute'

/** First thing on the sheet that slides over the cover: one statement, filled in word by word. */
export function Intro({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const statement = profile.bio.split(/\s*TODO/)[0]
  return (
    <section id="intro" className="mx-auto max-w-[1600px] scroll-mt-24 px-5 pt-28 pb-24 md:px-10 md:pt-40 md:pb-36">
      <Fade>
        <p className="label flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
        </p>
      </Fade>
      <ScrollWords text={statement} className="serif mt-10 max-w-[18ch] text-[clamp(2.6rem,6.4vw,6.6rem)] sm:max-w-[22ch]" />
      <Fade className="mt-14 flex flex-wrap gap-3">
        {(
          [
            ['Calibre', 'engineer', 'calibre'],
            ['Archive', 'engineer', 'archive'],
            ['Stream', 'engineer', 'stream'],
            ['Worldview', 'worldview', undefined],
          ] as [string, Mode, string | undefined][]
        ).map(([t, m, a], i) => (
          <button key={t} type="button" onClick={() => onNavigate(m, a)} className={pill(i === 0)}>
            <Roll>{t}</Roll>
            <ArrowDownRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:-rotate-45" strokeWidth={1.5} />
          </button>
        ))}
      </Fade>
    </section>
  )
}
