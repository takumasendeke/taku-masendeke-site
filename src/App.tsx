import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Cursor } from './components/Cursor'
import { TopBar } from './components/TopBar'
import { profile } from './data'
import { LenisProvider, scrollToId, useLenis } from './lib/lenis'
import { lux } from './lib/motion'
import { siteTitle, worldviewTitle } from './lib/pages'
import { type Side, setTheme } from './lib/theme'
import { hrefOf, type Mode, useHashRoute } from './lib/useHashRoute'
import { useOpened } from './lib/useOpened'
import { Calibre } from './sections/Calibre'
import { Education } from './sections/Education'
import { Footer } from './sections/Footer'
import { Intro } from './sections/Intro'
import { LidarHero } from './sections/LidarHero'

// Kept out of the first script: the overlays load the first time they open, Life and Worldview on
// their routes. Once the page has loaded they are all fetched at idle, so a first open rarely waits.
const chunks = {
  menu: () => import('./components/MenuDrawer'),
  search: () => import('./components/SearchOverlay'),
  gallery: () => import('./components/StreamGallery'),
  lidar: () => import('./lidar/lidar'), // Engineer's point cloud (three.js is shared with Life's cover)
  life: () => import('./sections/Life'),
  worldview: () => import('./sections/Worldview'),
  poster: () => import('./poster/poster'), // Worldview's poster (raw WebGL 2)
}
const MenuDrawer = lazy(() => chunks.menu().then((m) => ({ default: m.MenuDrawer })))
const SearchOverlay = lazy(() => chunks.search().then((m) => ({ default: m.SearchOverlay })))
const Life = lazy(() => chunks.life().then((m) => ({ default: m.Life })))
const Worldview = lazy(() => chunks.worldview().then((m) => ({ default: m.Worldview })))

/** Each route's side of the palette (src/lib/theme.ts), the one its landing was made for. */
const SIDE: Record<Mode, Side> = { engineer: 'dark', life: 'light', worldview: 'paper' }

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
  const { route, go } = useHashRoute()
  const { mode, anchor } = route
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const menuOpened = useOpened(menu)
  const searchOpened = useOpened(search)
  const reduce = useReducedMotion()
  usePrefetch()

  // Each route has its side of the palette: the colours flip with it (instantly under reduced
  // motion, and on the first render, which the head script in index.html has already painted).
  const first = useRef(true)
  useEffect(() => {
    setTheme(SIDE[mode], !reduce && !first.current)
    first.current = false
  }, [mode, reduce])

  // The tab's title follows the page, and so does the canonical address (what a phone's share sheet sends).
  useEffect(() => {
    const own = mode === 'worldview'
    document.title = own ? worldviewTitle(profile) : siteTitle(profile)
    const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (link) link.href = new URL(own ? hrefOf(mode) : import.meta.env.BASE_URL, link.href).href
  }, [mode])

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

  // A visit starts at the top, and so does each new chapter: the page that is leaving fades out
  // where it is (jumping it to its top would wake its cover just to unmount it), and the
  // scroll resets the moment the new one mounts.
  const toTop = useCallback(() => {
    lenis?.scrollTo(0, { immediate: true, force: true })
    if (!lenis) window.scrollTo(0, 0)
  }, [lenis])
  useEffect(toTop, [toTop])

  // Deep links scroll once the page (and any mode transition) has settled.
  // The target may not exist yet while the previous mode is still fading out, so wait for it.
  // On the route itself, not its values: following the same link again scrolls there again.
  useEffect(() => {
    const { anchor } = route
    if (!anchor) return
    let tries = 0
    let t = window.setTimeout(function attempt() {
      if (document.getElementById(anchor)) {
        t = window.setTimeout(() => scrollToId(lenis, anchor), 250)
      } else if (++tries < 40) t = window.setTimeout(attempt, 100)
    }, 200)
    return () => clearTimeout(t)
  }, [route, lenis])

  const navigate = useCallback((m: Mode, a?: string) => {
    go(m, a)
    if (m !== mode || a) return
    if (lenis) lenis.scrollTo(0, { duration: 1.6 })
    else window.scrollTo(0, 0)
  }, [go, mode, lenis])

  return (
    <>
      {/* Moves the focus only: the hash is the router's. */}
      <a href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-fg focus:px-4 focus:py-2 focus:text-canvas">
        Skip to content
      </a>
      <TopBar mode={mode} onMode={(m) => navigate(m)} onMenu={() => setMenu(true)} onSearch={() => setSearch(true)} />

      <AnimatePresence mode="wait" onExitComplete={toTop}>
        <motion.main key={mode} id="main" tabIndex={-1} className="outline-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={lux(0.7)}>
          {/* One boundary for the page and its footer, so the footer never shows alone while a page loads. */}
          <Suspense fallback={null}>
            {mode === 'engineer' ? (
              <>
                {/* The point cloud, fixed behind the page, falls back as the intro rises over it; the
                    page then runs on as one continuous dark ground. Engineering only: what a
                    recruiter came for. */}
                <LidarHero />
                <div className="relative z-10">
                  <Intro />
                  <Calibre anchor={anchor} />
                  <Education />
                </div>
              </>
            ) : mode === 'life' ? (
              <Life anchor={anchor} onNavigate={navigate} />
            ) : (
              <Worldview onNavigate={navigate} />
            )}
            <Footer mode={mode} onNavigate={navigate} />
          </Suspense>
        </motion.main>
      </AnimatePresence>

      <Suspense fallback={null}>
        {menuOpened && <MenuDrawer open={menu} onClose={() => setMenu(false)} mode={mode} onNavigate={navigate} />}
        {searchOpened && <SearchOverlay open={search} onClose={() => setSearch(false)} onSelect={navigate} />}
      </Suspense>
      <Cursor />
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
