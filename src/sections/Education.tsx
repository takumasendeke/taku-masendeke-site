import { Academics } from '../components/Academics'
import { Photo } from '../components/Photo'
import { Fade, SectionHead } from '../components/Reveal'
import { profile } from '../data'
import { pad } from '../lib/motion'

/**
 * Engineer → Education: the three schools as big crests with their years and one line each, then
 * the grades ("Academic record"). The story of those years is on the Life page.
 */
export function Education() {
  const schools = profile.education ?? []
  return (
    <section className="pb-rhythm-2">
      <div className="mx-auto max-w-[1600px] px-5 md:px-10">
        {/* On paper the title and its three schools share a sheet. */}
        <div className="print:break-inside-avoid">
          <SectionHead id="education" index="02" label="Schools & grades" title="Education" aside={`${pad(schools.length)} schools`} />
          <ol className="mt-rhythm grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-10 print:grid-cols-3">
            {schools.map((s, i) => (
              <li key={s.id}>
                <Fade delay={i * 0.08}>
                  {/* The crests are drawn on white; two of them carry it in the file. The crest is placed
                      absolutely, so its own size never stretches the tile past 5:4 (the rows stay level). */}
                  <div className="relative aspect-[5/4] rounded-[1.75rem] bg-white md:rounded-[2rem] print:hidden">
                    <Photo path={s.logo} alt={`${s.school} crest`} width={600} height={600} className="absolute left-[12%] top-[12%] h-[76%] w-[76%] object-contain" />
                  </div>
                  <div className="mt-6 flex items-baseline justify-between gap-4 border-b border-line pb-4 print:mt-0 print:pb-2">
                    <span className="mono text-[12px] text-accent">{s.years}</span>
                    {s.place && <span className="label">{s.place}</span>}
                  </div>
                  <h3 className="serif mt-5 text-[clamp(1.75rem,2.6vw,2.5rem)] leading-[1.02]">{s.school}</h3>
                  <p className="mt-3 max-w-[42ch] text-[15px] leading-relaxed text-muted">{s.note}</p>
                </Fade>
              </li>
            ))}
          </ol>
        </div>
        <Academics />
      </div>
    </section>
  )
}
