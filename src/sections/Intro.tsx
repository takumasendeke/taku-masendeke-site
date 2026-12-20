import { Fade } from '../components/Reveal'
import { ScrollWords } from '../components/ScrollWords'
import { Ticker } from '../components/Ticker'
import { profile } from '../data'

/** First thing on the sheet that slides over the cover: one short statement, then three drifting strips. */
export function Intro() {
  const statement = profile.headline ?? profile.bio.split(/\s*TODO/)[0]
  return (
    <section id="intro" className="scroll-mt-24 pt-28 pb-16 md:pt-40 md:pb-24">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        <Fade>
          <p className="label flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
          </p>
        </Fade>
        <ScrollWords text={statement} className="serif mt-10 max-w-[16ch] text-[clamp(2.6rem,6.4vw,6.6rem)]" />
      </div>
      {profile.marquee && (
        <div className="mt-16 md:mt-24">
          <Ticker rows={profile.marquee} />
        </div>
      )}
    </section>
  )
}
