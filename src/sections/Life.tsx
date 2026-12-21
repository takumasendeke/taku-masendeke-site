import { pill, Roll } from '../components/Roll'
import type { Mode } from '../lib/useHashRoute'
import { Archive } from './Archive'
import { Cover } from './Cover'
import { Segments } from './Segments'
import { Sport } from './Sport'
import { Stream } from './Stream'

const PARTS = [
  { id: 'sport', label: 'Sport' },
  { id: 'archive', label: 'Life story' },
  { id: 'stream', label: 'Stream' },
] as const

/**
 * The first page of Life, set behind the cover glass (Cover.tsx): the title, one line and the three
 * parts. It fills exactly one screen, so the page carries straight on when the cover lets go.
 */
function LifeIntro({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  return (
    <div id="life-intro" className="flex h-full items-center pt-16 md:pt-20">
      <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10">
        <p className="label flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-accent" /> Off the clock — Harare to Cape Town
        </p>
        <h2 className="serif mt-6 text-[clamp(4.5rem,min(16vw,24vh),15rem)] leading-[0.9] md:mt-8">Life.</h2>
        <p className="mt-6 max-w-[38ch] text-[17px] leading-relaxed text-muted md:mt-8 md:text-[19px]">
          Sport, the story from Harare to Cape Town, and the photographs: everything that is not on the CV.
        </p>
        <ul className="mt-8 flex flex-wrap gap-2 md:mt-10">
          {PARTS.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onNavigate('life', p.id)} className={pill()}>
                <Roll>{p.label}</Roll>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/**
 * The Life page, a lazy chunk, on the light side of the palette: the frosted portrait, which
 * shatters into the intro, then the three parts side by side, Sport, the Life story and the Stream.
 */
export function Life({ anchor, onNavigate }: { anchor?: string; onNavigate: (m: Mode, anchor?: string) => void }) {
  return (
    <>
      <Cover
        label={
          <>
            <span className="text-white">Life</span> — Vol. II
          </>
        }
        note={
          <>
            Off the clock
            <br />
            <span className="text-white">Harare — Cape Town</span>
          </>
        }
      >
        <LifeIntro onNavigate={onNavigate} />
      </Cover>
      <Segments onNavigate={onNavigate} mode="life" />
      <Sport />
      <Archive anchor={anchor} />
      <Stream anchor={anchor} />
    </>
  )
}
