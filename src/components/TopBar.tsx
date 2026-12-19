import { Lock, LockOpen, Search } from 'lucide-react'
import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useState } from 'react'
import { lux } from '../lib/motion'
import type { Mode } from '../lib/useHashRoute'
import { Roll } from './Roll'

interface Props {
  mode: Mode
  onMode: (m: Mode) => void
  onMenu: () => void
  onSearch: () => void
  onVault: () => void
  unlocked: boolean
}

/** Segmented pill: ENGINEER | WORLDVIEW. */
export function ModeSwitch({ mode, onMode, className = '' }: { mode: Mode; onMode: (m: Mode) => void; className?: string }) {
  return (
    <div className={`relative flex items-center rounded-full border border-line-2 bg-canvas p-1 ${className}`} role="group" aria-label="Mode">
      {(['engineer', 'worldview'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onMode(m)}
          aria-pressed={mode === m}
          className={`relative rounded-full px-3.5 py-2 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 ${mode === m ? 'text-canvas' : 'text-muted hover:text-fg'}`}
        >
          {mode === m && <motion.span layoutId="mode-pill" transition={lux(0.7)} className="absolute inset-0 rounded-full bg-fg" />}
          <span className="relative">{m}</span>
        </button>
      ))}
    </div>
  )
}

const iconPill = 'group flex h-10 items-center gap-2 rounded-full border border-line-2 bg-canvas px-3.5 text-[11px] font-medium tracking-[0.08em] uppercase transition-colors duration-500 hover:border-fg'

/** Floating header: slides away while scrolling down, returns on the way back up. */
export function TopBar({ mode, onMode, onMenu, onSearch, onVault, unlocked }: Props) {
  const { scrollY } = useScroll()
  const [hidden, setHidden] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => {
    const prev = scrollY.getPrevious() ?? 0
    setHidden((h) => (y > 160 && y > prev + 2 ? true : y < prev - 2 ? false : h))
  })

  return (
    <motion.header animate={{ y: hidden ? '-120%' : '0%' }} transition={lux(0.8)} className="pointer-events-none fixed inset-x-0 top-0 z-50">
      <div className="mx-auto flex h-20 max-w-[1600px] items-center justify-between gap-3 px-5 md:px-10">
        <a href="#/engineer" className="pointer-events-auto font-display text-[22px] font-semibold tracking-[-0.04em] text-fg" aria-label="Home">
          Taku<span className="text-accent">.</span>
        </a>

        <div className="pointer-events-auto flex items-center gap-2">
          <button type="button" onClick={onSearch} className={`${iconPill} text-fg`} aria-label="Search">
            <Search className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden lg:inline">
              <Roll>Search</Roll>
            </span>
            <kbd className="mono hidden text-[10px] text-faint lg:inline">⌘K</kbd>
          </button>
          <button type="button" onClick={onVault} aria-label={unlocked ? 'Lock vault' : 'Open vault'} className={`${iconPill} ${unlocked ? 'text-accent' : 'text-fg'}`}>
            {unlocked ? <LockOpen className="h-4 w-4" strokeWidth={1.5} /> : <Lock className="h-4 w-4" strokeWidth={1.5} />}
            <span className="hidden lg:inline">
              <Roll>Vault</Roll>
            </span>
          </button>
          <ModeSwitch mode={mode} onMode={onMode} className="hidden md:flex" />
          <button type="button" onClick={onMenu} className="group flex h-10 items-center gap-3 rounded-full bg-fg pl-4 pr-3.5 text-[11px] font-medium tracking-[0.08em] text-canvas uppercase transition-colors duration-500 hover:bg-accent">
            <span className="hidden sm:inline">
              <Roll>Menu</Roll>
            </span>
            <span className="flex gap-1" aria-hidden>
              <span className="h-1.5 w-1.5 rounded-full bg-current transition-transform duration-500 group-hover:-translate-y-0.5" />
              <span className="h-1.5 w-1.5 rounded-full bg-current transition-transform delay-75 duration-500 group-hover:translate-y-0.5" />
            </span>
            <span className="sr-only sm:hidden">Menu</span>
          </button>
        </div>
      </div>
    </motion.header>
  )
}
