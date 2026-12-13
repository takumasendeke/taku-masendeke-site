import { BookOpen, Cpu, Images, LayoutGrid, Lock, LockOpen, Search, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import type { View } from '../lib/useHashRoute'
import { spring } from '../lib/motion'
import { Glass } from './Glass'

const ITEMS: { id: View; label: string; Icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', Icon: LayoutGrid },
  { id: 'stream', label: 'Stream', Icon: Images },
  { id: 'engineering', label: 'Engineering', Icon: Cpu },
  { id: 'archive', label: 'Archive', Icon: BookOpen },
  { id: 'worldview', label: 'Worldview', Icon: Sparkles },
]

interface DockProps {
  view: View
  onNavigate: (v: View) => void
  onSearch: () => void
  onVault: () => void
  unlocked: boolean
}

function DockButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      whileHover={{ y: -3, scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      transition={spring}
      className="group relative flex h-11 w-11 items-center justify-center rounded-full sm:h-12 sm:w-12"
    >
      {active && (
        <motion.span layoutId="dock-active" transition={spring} className="absolute inset-0 rounded-full bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]" />
      )}
      <span className={`relative transition-colors ${active ? 'text-ink' : 'text-ink-2 group-hover:text-ink'}`}>{children}</span>
      <span className="pointer-events-none absolute -top-9 hidden whitespace-nowrap rounded-lg bg-raised px-2 py-1 text-[11px] font-medium text-ink opacity-0 shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-opacity group-hover:opacity-100 sm:block">
        {label}
      </span>
    </motion.button>
  )
}

/** Floating iOS/macOS-style dock — the primary navigation. */
export function Dock({ view, onNavigate, onSearch, onVault, unlocked }: DockProps) {
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Glass displacement={36} className="flex items-center gap-0.5 rounded-full bg-[rgba(22,22,26,0.62)] p-1.5 sm:gap-1">
        {ITEMS.map(({ id, label, Icon }) => (
          <DockButton key={id} label={label} active={view === id} onClick={() => onNavigate(id)}>
            <Icon className="h-[21px] w-[21px]" strokeWidth={1.5} />
          </DockButton>
        ))}
        <span className="mx-1 h-6 w-px bg-hairline-strong" aria-hidden />
        <DockButton label="Search (⌘K)" onClick={onSearch}>
          <Search className="h-[20px] w-[20px]" strokeWidth={1.5} />
        </DockButton>
        <DockButton label={unlocked ? 'Lock vault' : 'Private vault'} onClick={onVault}>
          {unlocked ? <LockOpen className="h-[18px] w-[18px] text-ink" strokeWidth={1.5} /> : <Lock className="h-[18px] w-[18px] opacity-70" strokeWidth={1.5} />}
        </DockButton>
      </Glass>
    </nav>
  )
}
