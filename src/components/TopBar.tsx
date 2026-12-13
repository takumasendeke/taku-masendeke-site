import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { profile } from '../data'
import { spring } from '../lib/motion'
import type { View } from '../lib/useHashRoute'
import { Glass } from './Glass'

/** Top chrome: monogram, the Professional ↔ Philosophy segmented control, search. */
export function TopBar({ view, onNavigate, onSearch }: { view: View; onNavigate: (v: View) => void; onSearch: () => void }) {
  const philosophy = view === 'worldview'
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-3 px-4 pb-6 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-obsidian/90 via-obsidian/60 to-transparent" />
      <button
        type="button"
        onClick={() => onNavigate('overview')}
        className="pointer-events-auto text-[15px] font-semibold tracking-tight text-ink"
        aria-label="Home"
      >
        <span className="hidden sm:inline">{profile.name}</span>
        <span className="sm:hidden">{profile.shortName}</span>
      </button>

      <Glass displacement={0} className="pointer-events-auto flex rounded-full bg-[rgba(22,22,26,0.55)] p-1 text-[13px] font-medium">
        {(
          [
            ['Professional', false],
            ['Philosophy', true],
          ] as const
        ).map(([label, isPhil]) => {
          const active = philosophy === isPhil
          return (
            <button
              key={label}
              type="button"
              onClick={() => onNavigate(isPhil ? 'worldview' : 'overview')}
              className={`relative rounded-full px-3.5 py-1.5 transition-colors ${active ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}
              aria-pressed={active}
            >
              {active && <motion.span layoutId="segment" transition={spring} className="absolute inset-0 rounded-full bg-white/[0.12]" />}
              <span className="relative">{label}</span>
            </button>
          )
        })}
      </Glass>

      <button
        type="button"
        onClick={onSearch}
        className="pointer-events-auto hidden items-center gap-2 rounded-full px-3 py-1.5 text-[13px] text-ink-2 shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-colors hover:text-ink sm:flex"
      >
        <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
        Search
        <kbd className="font-sans text-[11px] text-ink-3">⌘K</kbd>
      </button>
      <span className="w-8 sm:hidden" aria-hidden />
    </header>
  )
}
