import { Ticker } from '../components/Ticker'
import { profile } from '../data'

/**
 * The Engineer page's first screen after the point cloud (LidarHero.tsx): one short statement and
 * what the owner is looking for, centred in the screen, and the three drifting strips along the
 * bottom. It rises over the cloud as the cloud falls back and fades.
 */
export function Intro() {
  return (
    <section id="intro" className="flex min-h-[100svh] flex-col print:min-h-0">
      <div className="flex min-h-0 flex-1 items-center pt-16 md:pt-20 print:pt-0 print:pb-rhythm">
        <div className="mx-auto w-full max-w-[1600px] px-5 md:px-10">
          <p className="label flex items-center gap-3 print:hidden">
            <span className="h-2 w-2 rounded-full bg-accent" /> {profile.title} — {profile.location}
          </p>
          {/* Side by side where there is room: under the statement the line would push the strips off a laptop's screen. */}
          <div className="mt-6 flex flex-col gap-8 print:mt-0 print:gap-3 md:mt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
            <p className="serif max-w-[16ch] text-[clamp(2.4rem,min(6.4vw,9.5vh),6.6rem)] print:max-w-none print:text-[24px]">{profile.headline ?? profile.bio}</p>
            {profile.seeking && <p className="max-w-[34ch] text-balance text-[clamp(1.05rem,1.45vw,1.4rem)] leading-[1.6] text-fg print:max-w-none print:text-[15px]">{profile.seeking}</p>}
          </div>
        </div>
      </div>
      {profile.marquee && <Ticker rows={profile.marquee} />}
    </section>
  )
}
