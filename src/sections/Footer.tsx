import { profile } from '../data'
import type { Mode } from '../lib/useHashRoute'

export function Footer({ onNavigate }: { onNavigate: (m: Mode, anchor?: string) => void }) {
  const links: [string, Mode, string?][] = [
    ['Calibre', 'engineer', 'calibre'],
    ['Archive', 'engineer', 'archive'],
    ['Stream', 'engineer', 'stream'],
    ['Worldview', 'worldview'],
  ]
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto max-w-[1600px] px-5 pt-24 pb-10 md:px-10">
        <p className="serif text-[clamp(2.75rem,9vw,9rem)] leading-[0.9]">Takudzwa Antony Masendeke</p>
        <div className="mt-20 grid gap-10 border-t border-hairline pt-10 sm:grid-cols-3">
          <div>
            <p className="label mb-4">Sections</p>
            <ul className="space-y-2 text-[14px]">
              {links.map(([t, m, a]) => (
                <li key={t}>
                  <button type="button" onClick={() => onNavigate(m, a)} className="link-draw text-rhodium hover:text-ivory">
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="label mb-4">Correspondence</p>
            <ul className="space-y-2 text-[14px] text-rhodium">
              <li>{profile.location}</li>
              {profile.contact.email && (
                <li>
                  <a href={`mailto:${profile.contact.email}`} className="link-draw hover:text-ivory">
                    {profile.contact.email}
                  </a>
                </li>
              )}
              <li>
                <a href={profile.contact.linkedin} target="_blank" rel="noreferrer" className="link-draw hover:text-ivory">
                  LinkedIn
                </a>
              </li>
              {profile.contact.github && (
                <li>
                  <a href={profile.contact.github} target="_blank" rel="noreferrer" className="link-draw hover:text-ivory">
                    GitHub
                  </a>
                </li>
              )}
            </ul>
          </div>
          <div>
            <p className="label mb-4">Colophon</p>
            <p className="text-[13px] leading-relaxed text-rhodium">Set in Cormorant Garamond, DM Sans and JetBrains Mono. Built by hand in Cape Town.</p>
          </div>
        </div>
        <div className="mt-16 flex justify-between border-t border-hairline pt-6">
          <span className="mono text-[10px] text-rhodium-2">© {new Date().getFullYear()} T. A. MASENDEKE</span>
          <span className="mono text-[10px] text-rhodium-2">VOL. I</span>
        </div>
      </div>
    </footer>
  )
}
