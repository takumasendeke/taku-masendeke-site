import { Ticker } from '../components/Ticker'
import { profile } from '../data'

/**
 * The first page, set behind the cover glass (see Cover.tsx): one short statement centred in the
 * screen, and the three drifting strips along the bottom. It fills exactly one screen, so the
 * page carries straight on into the contents when the cover lets go.
 */
export function Intro() {
  const statement = profile.headline ?? profile.bio.split(/\s*TODO/)[0]
  return (
    <div id="intro" className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 items-center pt-16 md:pt-20">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10">
          <p className="label flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
          </p>
          <p className="serif mt-6 max-w-[16ch] text-[clamp(2.4rem,min(6.4vw,9.5vh),6.6rem)] md:mt-8">{statement}</p>
        </div>
      </div>
      {profile.marquee && <Ticker rows={profile.marquee} />}
    </div>
  )
}
