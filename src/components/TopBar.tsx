import { Lock, LockOpen, Search } from 'lucide-react'
import { useMotionValueEvent, useScroll } from 'motion/react'
import { useState } from 'react'
import type { Mode } from '../lib/useHashRoute'
import { ScrollDial } from './ScrollDial'

interface Props {
  mode: Mode
  onMode: (m: Mode) => void
  onMenu: () => void
  onSearch: () => void
  onVault: () => void
  unlocked: boolean
}

export function ModeSwitch({ mode, onMode, className = '' }: { mode: Mode; onMode: (m: Mode) => void; className?: string }) {
  return (
    <div className={`flex items-center border border-hairline-2 ${className}`} role="group" aria-label="Mode">
      {(['engineer', 'worldview'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onMode(m)}
          aria-pressed={mode === m}
          className={`px-3 py-[7px] text-[10px] font-medium tracking-[0.2em] uppercase transition-colors duration-500 ${mode === m ? 'bg-ivory text-obsidian' : 'text-rhodium hover:text-ivory'}`}
        >
          {m}
        </button>
      ))}
    </div>
  )
}

/** Sticky editorial bar — transparent over the cover, solid with a hairline once scrolled. */
export function TopBar({ mode, onMode, onMenu, onSearch, onVault, unlocked }: Props) {
  const { scrollY } = useScroll()
  const [solid, setSolid] = useState(false)
  useMotionValueEvent(scrollY, 'change', (y) => setSolid(y > 40))

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color] duration-700 ${solid ? 'border-hairline bg-obsidian' : 'border-transparent bg-transparent'}`}
    >
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-4 px-5 md:grid md:grid-cols-[1fr_auto_1fr] md:px-10">
        <div className="flex items-center gap-6">
          <a href="#/engineer" className="serif text-[22px] tracking-[0.04em] text-ivory" aria-label="Home">
            TAM
          </a>
          <button type="button" onClick={onMenu} className="group flex items-center gap-3 text-[11px] font-medium tracking-[0.2em] uppercase text-ivory">
            <span className="flex w-5 flex-col gap-[5px]">
              <span className="h-px w-full bg-ivory transition-transform duration-500 group-hover:scale-x-75 origin-left" />
              <span className="h-px w-full bg-ivory" />
            </span>
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>

        <p className="hidden text-center font-sans text-[11px] font-medium tracking-[0.32em] text-ivory md:block">TAKUDZWA ANTONY MASENDEKE</p>

        <div className="flex items-center justify-end gap-5">
          <ScrollDial />
          <button type="button" onClick={onSearch} className="flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] uppercase text-rhodium transition-colors hover:text-ivory">
            <Search className="h-[15px] w-[15px]" strokeWidth={1.25} />
            <span className="hidden lg:inline">Search</span>
            <kbd className="mono hidden text-[10px] text-rhodium-2 lg:inline">⌘K</kbd>
          </button>
          <button
            type="button"
            onClick={onVault}
            aria-label={unlocked ? 'Lock vault' : 'Open vault'}
            className={`flex items-center gap-2 text-[11px] font-medium tracking-[0.2em] uppercase transition-colors hover:text-ivory ${unlocked ? 'text-gold' : 'text-rhodium'}`}
          >
            {unlocked ? <LockOpen className="h-[15px] w-[15px]" strokeWidth={1.25} /> : <Lock className="h-[15px] w-[15px]" strokeWidth={1.25} />}
            <span className="hidden lg:inline">Vault</span>
          </button>
          <ModeSwitch mode={mode} onMode={onMode} className="hidden md:flex" />
        </div>
      </div>
    </header>
  )
}
