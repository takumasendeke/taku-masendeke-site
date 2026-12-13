import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Dock } from './components/Dock'
import { SearchPalette } from './components/SearchPalette'
import { TopBar } from './components/TopBar'
import { VaultDialog } from './components/VaultDialog'
import { type View, useHashRoute } from './lib/useHashRoute'
import { isVaultUnlocked, lockVault } from './lib/vault'
import { Archive } from './views/Archive'
import { Engineering } from './views/Engineering'
import { Overview } from './views/Overview'
import { Stream } from './views/Stream'
import { Worldview } from './views/Worldview'

export default function App() {
  const { view, anchor, go } = useHashRoute()
  const [searchOpen, setSearchOpen] = useState(false)
  const [vaultOpen, setVaultOpen] = useState(false)
  const [unlocked, setUnlocked] = useState(isVaultUnlocked)

  // ⌘K / Ctrl+K opens search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((o) => !o)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // New view → top of page; then scroll to an in-page anchor if one was requested.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view])
  useEffect(() => {
    if (!anchor) return
    const t = setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 450)
    return () => clearTimeout(t)
  }, [view, anchor])

  const navigate = useCallback((v: View, a?: string) => go(v, a), [go])

  const onVault = () => {
    if (unlocked) {
      lockVault()
      setUnlocked(false)
    } else setVaultOpen(true)
  }

  return (
    <div className="min-h-[100dvh] bg-obsidian text-ink">
      <TopBar view={view} onNavigate={navigate} onSearch={() => setSearchOpen(true)} />

      <AnimatePresence mode="wait">
        <motion.main
          key={view}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.35, ease: [0.28, 0.11, 0.32, 1] }}
        >
          {view === 'overview' && <Overview go={navigate} />}
          {view === 'stream' && <Stream unlocked={unlocked} anchor={anchor} />}
          {view === 'engineering' && <Engineering anchor={anchor} />}
          {view === 'archive' && <Archive />}
          {view === 'worldview' && <Worldview />}
        </motion.main>
      </AnimatePresence>

      <Dock view={view} onNavigate={(v) => navigate(v)} onSearch={() => setSearchOpen(true)} onVault={onVault} unlocked={unlocked} />
      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} onSelect={navigate} unlocked={unlocked} />
      <VaultDialog open={vaultOpen} onClose={() => setVaultOpen(false)} onUnlocked={() => setUnlocked(true)} />
    </div>
  )
}
