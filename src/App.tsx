import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Cursor } from './components/Cursor'
import { MenuDrawer } from './components/MenuDrawer'
import { SearchOverlay } from './components/SearchOverlay'
import { TopBar } from './components/TopBar'
import { VaultModal } from './components/VaultModal'
import { LenisProvider, scrollToId, useLenis } from './lib/lenis'
import { lux } from './lib/motion'
import { type Mode, useHashRoute } from './lib/useHashRoute'
import { isVaultUnlocked, lockVault } from './lib/vault'
import { Archive } from './sections/Archive'
import { Calibre } from './sections/Calibre'
import { EasterEgg } from './easter-egg/EasterEgg'
import { Footer } from './sections/Footer'
import { Hero } from './sections/Hero'
import { Intro } from './sections/Intro'
import { Segments } from './sections/Segments'
import { Sport } from './sections/Sport'
import { Stream } from './sections/Stream'
import { Worldview } from './sections/Worldview'

function Site() {
  const lenis = useLenis()
  const { mode, anchor, go } = useHashRoute()
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const [vault, setVault] = useState(false)
  const [unlocked, setUnlocked] = useState(isVaultUnlocked)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch((s) => !s)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // Switching mode starts at the top of the new chapter.
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true, force: true })
    if (!lenis) window.scrollTo(0, 0)
  }, [mode, lenis])

  // Deep links scroll once the page (and any mode transition) has settled.
  // The target may not exist yet while the previous mode is still fading out, so wait for it.
  useEffect(() => {
    if (!anchor) return
    let tries = 0
    let t = window.setTimeout(function attempt() {
      if (document.getElementById(anchor)) {
        t = window.setTimeout(() => scrollToId(lenis, anchor), 250)
      } else if (++tries < 40) t = window.setTimeout(attempt, 100)
    }, 200)
    return () => clearTimeout(t)
  }, [mode, anchor, lenis])

  const navigate = useCallback((m: Mode, a?: string) => {
    if (m === mode && !a) {
      go(m)
      lenis?.scrollTo(0, { duration: 1.6 })
      return
    }
    go(m, a)
  }, [go, mode, lenis])

  const onVault = () => {
    if (unlocked) {
      lockVault()
      setUnlocked(false)
    } else setVault(true)
  }

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-canvas">
        Skip to content
      </a>
      <TopBar mode={mode} onMode={(m) => navigate(m)} onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} onVault={onVault} unlocked={unlocked} />

      <AnimatePresence mode="wait">
        <motion.main key={mode} id="main" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={lux(0.7)}>
          {mode === 'engineer' ? (
            <>
              <Hero />
              {/* The page slides up over the pinned cover as a rounded sheet. */}
              <div className="relative z-10 rounded-t-[2rem] bg-canvas shadow-[0_-30px_80px_-30px_rgba(11,12,15,0.35)] md:rounded-t-[3rem]">
                <Intro />
                <Segments onNavigate={navigate} />
                <Calibre anchor={anchor} />
                <Sport />
                <Archive anchor={anchor} />
                <Stream unlocked={unlocked} anchor={anchor} />
              </div>
            </>
          ) : (
            <Worldview />
          )}
          <Footer onNavigate={navigate} />
          <EasterEgg />
        </motion.main>
      </AnimatePresence>

      <MenuDrawer open={menu} onClose={() => setMenu(false)} mode={mode} onNavigate={navigate} />
      <SearchOverlay open={search} onClose={() => setSearch(false)} onSelect={navigate} unlocked={unlocked} />
      <Cursor />
      <VaultModal open={vault} onClose={() => setVault(false)} onUnlocked={() => setUnlocked(true)} />
    </>
  )
}

export default function App() {
  return (
    <LenisProvider>
      <Site />
    </LenisProvider>
  )
}
