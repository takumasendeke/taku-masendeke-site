import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { philosophy, profile, projects, stream, wiki } from '../data'
import { lux, roman } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { Guilloche } from './Guilloche'
import { Heatmap } from './Heatmap'
import { Overlay } from './Overlay'
import { Roll } from './Roll'
import { ModeSwitch } from './TopBar'

interface Item {
  id: string
  mode: Mode
  anchor?: string
  title: string
  kicker: string
  preview: () => React.ReactNode
}

const ITEMS: Item[] = [
  {
    id: 'cover',
    mode: 'engineer',
    title: 'Cover',
    kicker: 'The monograph',
    preview: () => (
      <div className="flex h-full items-center justify-center">
        <Guilloche className="aspect-square w-[70%]" />
      </div>
    ),
  },
  {
    id: 'calibre',
    mode: 'engineer',
    anchor: 'calibre',
    title: 'Calibre',
    kicker: 'Engineering portfolio',
    preview: () => (
      <div>
        <p className="label !text-accent">Calibre {projects.flagship.calibre}</p>
        <p className="serif mt-4 text-[56px]">{projects.flagship.name}</p>
        <p className="mt-4 max-w-sm text-muted">{projects.flagship.tagline}</p>
        <ul className="mt-10 border-t border-line">
          {projects.projects.slice(0, 5).map((p) => (
            <li key={p.id} className="flex justify-between border-b border-line py-3 text-[13px]">
              <span>{p.title}</span>
              <span className="label">{p.category}</span>
            </li>
          ))}
        </ul>
      </div>
    ),
  },
  {
    id: 'archive',
    mode: 'engineer',
    anchor: 'archive',
    title: 'Archive',
    kicker: 'A personal encyclopaedia',
    preview: () => (
      <ol className="border-t border-line">
        {wiki.chapters.map((c, i) => (
          <li key={c.id} className="flex items-baseline gap-6 border-b border-line py-5">
            <span className="mono w-8 text-accent">{roman(i + 1)}</span>
            <span className="serif text-[30px]">{c.title}</span>
          </li>
        ))}
      </ol>
    ),
  },
  {
    id: 'stream',
    mode: 'engineer',
    anchor: 'stream',
    title: 'Stream',
    kicker: 'Plates & training journal',
    preview: () => (
      <div>
        <p className="label mb-6">{stream.entries.filter((e) => !e.private).length} public plates · 52-week telemetry</p>
        <Heatmap sessions={profile.training.sessions} weeks={36} />
      </div>
    ),
  },
  {
    id: 'worldview',
    mode: 'worldview',
    title: 'Worldview',
    kicker: 'Essays from first principles',
    preview: () => (
      <ol className="border-t border-line">
        {[...philosophy.essays.map((e) => e.title), philosophy.principlesTitle].map((t, i) => (
          <li key={t} className="flex items-baseline gap-6 border-b border-line py-5">
            <span className="mono w-8 text-accent">{roman(i + 1)}</span>
            <span className="serif text-[30px]">{t}</span>
          </li>
        ))}
      </ol>
    ),
  },
]

/** Full-screen two-column navigation: large serif index left, live preview right. */
export function MenuDrawer({ open, onClose, mode, onNavigate }: { open: boolean; onClose: () => void; mode: Mode; onNavigate: (m: Mode, anchor?: string) => void }) {
  const [hover, setHover] = useState(ITEMS[1].id)
  const active = ITEMS.find((i) => i.id === hover) ?? ITEMS[0]
  const pick = (i: Item) => {
    onClose()
    onNavigate(i.mode, i.anchor)
  }

  return (
    <Overlay open={open} onClose={onClose} label="Menu">
      <div className="mx-auto flex min-h-full max-w-[1600px] flex-col px-5 md:px-10">
        <div className="flex h-20 items-center justify-between">
          <button type="button" onClick={onClose} data-autofocus className="group flex h-10 items-center gap-2 rounded-full bg-fg pl-3.5 pr-4 text-[11px] font-medium tracking-[0.08em] text-canvas uppercase transition-colors hover:bg-accent">
            <X className="h-4 w-4 transition-transform duration-500 group-hover:rotate-90" strokeWidth={1.5} /> <Roll>Close</Roll>
          </button>
          <ModeSwitch mode={mode} onMode={(m) => (onClose(), onNavigate(m))} />
        </div>

        <div className="grid flex-1 gap-10 py-12 lg:grid-cols-2 lg:gap-20 lg:py-20">
          <nav aria-label="Sections">
            <ol>
              {ITEMS.map((item, i) => (
                <li key={item.id} className="border-b border-line first:border-t">
                  <button
                    type="button"
                    onMouseEnter={() => setHover(item.id)}
                    onFocus={() => setHover(item.id)}
                    onClick={() => pick(item)}
                    className="group flex w-full items-baseline gap-6 py-5 text-left md:py-6"
                  >
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={lux(1, 0.3 + i * 0.06)} className="mono w-10 shrink-0 text-[12px] text-accent">
                      {roman(i + 1)}
                    </motion.span>
                    <span className="block overflow-hidden">
                      <motion.span
                        initial={{ y: '105%' }}
                        animate={{ y: 0 }}
                        transition={lux(1.1, 0.25 + i * 0.07)}
                        className={`serif block text-[clamp(2.75rem,5.4vw,5rem)] transition-colors duration-500 ${hover === item.id ? 'text-fg' : 'text-faint/70 group-hover:text-fg'}`}
                      >
                        {item.title}
                      </motion.span>
                    </span>
                    <span className="label ml-auto hidden self-center text-right md:block lg:hidden">{item.kicker}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>

          <aside className="relative hidden min-h-[420px] rounded-[2rem] bg-surface p-10 lg:block" aria-hidden>
            <AnimatePresence mode="wait">
              <motion.div key={active.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={lux(0.6)} className="h-full">
                {active.preview()}
              </motion.div>
            </AnimatePresence>
          </aside>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line py-6 text-[12px] text-muted">
          <span className="label">{profile.title} — {profile.location}</span>
          <a href={profile.contact.linkedin} target="_blank" rel="noreferrer" className="label link-draw hover:!text-fg">
            LinkedIn
          </a>
        </div>
      </div>
    </Overlay>
  )
}
