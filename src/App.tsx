import { AnimatePresence, motion } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Cursor } from './components/Cursor'
import { TopBar } from './components/TopBar'
import { LenisProvider, scrollToId, useLenis } from './lib/lenis'
import { lux } from './lib/motion'
import { type Mode, useHashRoute } from './lib/useHashRoute'
import { useOpened } from './lib/useOpened'
import { isVaultUnlocked, lockVault } from './lib/vault'
import { Archive } from './sections/Archive'
import { Calibre } from './sections/Calibre'
import { Cover } from './sections/Cover'
import { Footer } from './sections/Footer'
import { Segments } from './sections/Segments'
import { Sport } from './sections/Sport'
import { Stream } from './sections/Stream'

// Kept out of the first script: the overlays load the first time they open, Worldview on its
// route. Once the page has loaded they are all fetched at idle, so a first open rarely waits.
const chunks = {
  menu: () => import('./components/MenuDrawer'),
  search: () => import('./components/SearchOverlay'),
  vault: () => import('./components/VaultModal'),
  gallery: () => import('./components/StreamGallery'),
  worldview: () => import('./sections/Worldview'),
}
const MenuDrawer = lazy(() => chunks.menu().then((m) => ({ default: m.MenuDrawer })))
const SearchOverlay = lazy(() => chunks.search().then((m) => ({ default: m.SearchOverlay })))
const VaultModal = lazy(() => chunks.vault().then((m) => ({ default: m.VaultModal })))
const Worldview = lazy(() => chunks.worldview().then((m) => ({ default: m.Worldview })))

function usePrefetch() {
  useEffect(() => {
    let id = 0
    const ric = typeof requestIdleCallback === 'function'
    const fetchAll = () => Object.values(chunks).forEach((load) => void load().catch(() => {}))
    const start = () => (id = ric ? requestIdleCallback(fetchAll, { timeout: 5000 }) : window.setTimeout(fetchAll, 3000))
    if (document.readyState === 'complete') start()
    else addEventListener('load', start, { once: true })
    return () => {
      removeEventListener('load', start)
      if (ric) cancelIdleCallback(id)
      else window.clearTimeout(id)
    }
  }, [])
}

function Site() {
  const lenis = useLenis()
  const { mode, anchor, go } = useHashRoute()
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const [vault, setVault] = useState(false)
  const [unlocked, setUnlocked] = useState(isVaultUnlocked)
  const menuOpened = useOpened(menu)
  const searchOpened = useOpened(search)
  const vaultOpened = useOpened(vault)
  usePrefetch()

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
          {/* One boundary for the page and its footer, so the footer never shows alone while Worldview loads. */}
          <Suspense fallback={null}>
            {mode === 'engineer' ? (
              <>
                {/* The cover glass shatters into the intro; the page then runs on as one continuous ground. */}
                <Cover />
                <Segments onNavigate={navigate} />
                <Calibre anchor={anchor} />
                <Sport />
                <Archive anchor={anchor} />
                <Stream unlocked={unlocked} anchor={anchor} />
              </>
            ) : (
              <Worldview />
            )}
            <Footer onNavigate={navigate} />
          </Suspense>
        </motion.main>
      </AnimatePresence>

      <Suspense fallback={null}>
        {menuOpened && <MenuDrawer open={menu} onClose={() => setMenu(false)} mode={mode} onNavigate={navigate} />}
        {searchOpened && <SearchOverlay open={search} onClose={() => setSearch(false)} onSelect={navigate} unlocked={unlocked} />}
      </Suspense>
      <Cursor />
      <Suspense fallback={null}>{vaultOpened && <VaultModal open={vault} onClose={() => setVault(false)} onUnlocked={() => setUnlocked(true)} />}</Suspense>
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
