import { X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { profile, segment, segments, type Segment } from '../data'
import { lux, roman } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { Overlay } from './Overlay'
import { Photo } from './Photo'
import { Roll } from './Roll'
import { SegmentImage } from './SegmentImage'
import { ModeSwitch } from './TopBar'

interface Item {
  id: string
  mode: Mode
  anchor?: string
  title: string
  kicker: string
  preview: () => React.ReactNode
}

const segPreview = (id: Segment['id']) => () => {
  const s = segment(id)
  return (
    <div className="flex h-full flex-col">
      <div className="aspect-[16/10] overflow-hidden rounded-[1.5rem]">
        <SegmentImage s={s} />
      </div>
      <p className="label mt-6">{s.kicker}</p>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{s.summary}</p>
    </div>
  )
}

const ITEMS: Item[] = [
  {
    id: 'cover',
    mode: 'engineer',
    title: 'Cover',
    kicker: profile.title,
    preview: () => (
      <div className="flex h-full flex-col">
        <div className="aspect-[16/10] overflow-hidden rounded-[1.5rem]">
          <Photo path="media/portrait.jpg" alt="" loading="eager" className="h-full w-full object-cover object-[50%_43%] blur-[6px] scale-110" />
        </div>
        <p className="label mt-6">{profile.title} — {profile.location}</p>
      </div>
    ),
  },
  ...segments.map((s) => ({ id: s.id, mode: s.mode, anchor: s.anchor, title: s.title, kicker: s.kicker, preview: segPreview(s.id) })),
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
