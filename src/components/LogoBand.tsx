import { profile } from '../data'
import { mediaSrc } from '../lib/media'

type Logo = { id: string; label: string; href?: string; file?: string }

/** The software I use, as logo tiles (skillicons.dev's where it has them, the projects' own logos on matching tiles otherwise), then where to find me. */
const LOGOS: Logo[] = [
  { id: 'feko', label: 'Altair Feko', file: 'feko.png' },
  { id: 'matlab', label: 'MATLAB' },
  { id: 'simulink', label: 'Simulink', file: 'simulink.png' },
  { id: 'python', label: 'Python' },
  { id: 'numpy', label: 'NumPy' },
  { id: 'matplotlib', label: 'Matplotlib' },
  { id: 'c', label: 'C' },
  { id: 'cpp', label: 'C++' },
  { id: 'kicad', label: 'KiCad', file: 'kicad.png' },
  { id: 'git', label: 'Git' },
  { id: 'linux', label: 'Linux' },
  { id: 'github', label: 'GitHub', href: profile.contact.github },
  { id: 'linkedin', label: 'LinkedIn', href: profile.contact.linkedin },
  ...(profile.contact.email ? [{ id: 'email', label: 'Email', href: `mailto:${profile.contact.email}` }] : []),
]

function Tile({ l, copy }: { l: Logo; copy: boolean }) {
  const body = (
    <>
      <img
        src={mediaSrc(`media/skills/${l.file ?? `${l.id}.svg`}`)}
        alt=""
        width={256}
        height={256}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="size-[clamp(3.5rem,6vw,5.25rem)] rounded-[23%] ring-1 ring-line transition-transform duration-500 ease-lux group-hover:-translate-y-1"
      />
      <span className="label mt-3 whitespace-nowrap">{l.label}</span>
    </>
  )
  const cls = 'group flex shrink-0 flex-col items-center px-[clamp(0.9rem,1.6vw,1.6rem)]'
  if (!l.href) return <span className={cls} data-copy={copy || undefined} aria-hidden={copy || undefined}>{body}</span>
  const ext = /^https?:/.test(l.href)
  return (
    <a
      href={l.href}
      target={ext ? '_blank' : undefined}
      rel={ext ? 'noreferrer' : undefined}
      aria-label={l.label}
      aria-hidden={copy || undefined}
      tabIndex={copy ? -1 : undefined}
      data-copy={copy || undefined}
      data-cursor={l.label}
      className={`${cls} rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-accent`}
    >
      {body}
    </a>
  )
}

/** A full-bleed band of tool and skill logos drifting across the screen; it pauses under the pointer or keyboard focus, and stands still (wrapped, once) under reduced motion. */
export function LogoBand() {
  // One pass is about 15 tiles; three passes per half overfill even an ultra-wide screen, two halves loop seamlessly.
  const half = (h: number) =>
    [0, 1, 2].flatMap((r) => LOGOS.map((l) => <Tile key={`${h}-${r}-${l.id}`} l={l} copy={h > 0 || r > 0} />))
  return (
    <div className="logo-band relative overflow-x-clip py-rhythm print:hidden" role="region" aria-label="Tools, skills and links">
      <div className="ticker-track flex w-max items-start" style={{ ['--ticker-s' as string]: '90s' }}>
        {half(0)}
        {half(1)}
      </div>
      {/* Fade the ends into the ground. */}
      <div aria-hidden className="logo-fade pointer-events-none absolute inset-y-0 left-0 w-[8vw] bg-gradient-to-r from-canvas to-transparent" />
      <div aria-hidden className="logo-fade pointer-events-none absolute inset-y-0 right-0 w-[8vw] bg-gradient-to-l from-canvas to-transparent" />
    </div>
  )
}
