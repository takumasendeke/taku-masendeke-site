import { Ticker } from '../components/Ticker'
import { profile } from '../data'

/**
 * The Engineer page's first screen after the point cloud (LidarHero.tsx): one short statement
 * centred in the screen, and the three drifting strips along the bottom. It rises over the cloud
 * as the cloud falls back and fades.
 */
export function Intro() {
  const statement = profile.headline ?? profile.bio.split(/\s*TODO/)[0]
  return (
    <section id="intro" className="flex min-h-[100svh] flex-col">
      <div className="flex min-h-0 flex-1 items-center pt-16 md:pt-20">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10">
          <p className="label flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
          </p>
          <p className="serif mt-6 max-w-[16ch] text-[clamp(2.4rem,min(6.4vw,9.5vh),6.6rem)] md:mt-8">{statement}</p>
        </div>
      </div>
      {profile.marquee && <Ticker rows={profile.marquee} />}
    </section>
  )
}
