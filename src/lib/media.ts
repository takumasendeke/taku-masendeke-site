import type { StreamEntry } from '../data'

/**
 * Media plumbing shared by every photograph on the site, and by the cover's WebGL textures.
 *
 * Paths in the data files are relative to `public/` ("media/stream/five.jpg"). They are resolved
 * against Vite's BASE_URL, never root-relative, so the site works under GitHub Pages' /<repo>/
 * prefix as well as at a domain's root. Routing lives in the hash (`#/engineer/…`), which never
 * takes part in URL resolution, and the page has no <base> element: what this returns is exactly
 * what the browser requests.
 */
export function mediaSrc(path?: string) {
  if (!path) return ''
  // http(s):, data:, blob: and protocol-relative URLs pass through untouched.
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return path
  const base = import.meta.env.BASE_URL
  // Already resolved (so calling this twice is harmless).
  if (base !== '/' && path.startsWith(base)) return path
  // A root-relative "/media/…" would miss the base path on Pages: anchor it under the base.
  return `${base}${path.replace(/^\/+/, '')}`
}

export const ASPECT: Record<StreamEntry['aspect'], string> = { '4:5': '4 / 5', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' }

/** Console diagnostics for an image that did not load: what was asked for, what decoded, and where from. */
export function reportBroken(img: HTMLImageElement, what = 'photo') {
  console.warn(`[media] ${what} failed to load`, {
    url: img.currentSrc || img.src,
    natural: `${img.naturalWidth}×${img.naturalHeight}`,
    base: import.meta.env.BASE_URL,
    page: location.href,
  })
}

/**
 * Fired (once per frame at most) when something may have moved content: an image decoding, a
 * panel opening. The cover's ScrollTrigger listens while it exists (`watchLayout`) and
 * re-measures; nothing here imports GSAP, so the main bundle stays free of it.
 */
export const LAYOUT_SETTLE = 'layout:settle'

let queued = 0
export function settleLayout() {
  if (queued) return
  queued = requestAnimationFrame(() => {
    queued = 0
    window.dispatchEvent(new Event(LAYOUT_SETTLE))
  })
}
