import { Fade } from '../components/Reveal'
import { ScrollWords } from '../components/ScrollWords'
import { profile } from '../data'

/** First thing on the sheet that slides over the cover: one statement, filled in word by word. */
export function Intro() {
  const statement = profile.bio.split(/\s*TODO/)[0]
  return (
    <section id="intro" className="mx-auto max-w-[1600px] scroll-mt-24 px-5 pt-28 pb-24 md:px-10 md:pt-40 md:pb-32">
      <Fade>
        <p className="label flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
        </p>
      </Fade>
      <ScrollWords text={statement} className="serif mt-10 max-w-[18ch] text-[clamp(2.6rem,6.4vw,6.6rem)] sm:max-w-[22ch]" />
    </section>
  )
}
