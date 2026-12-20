import { useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { mediaSrc, reportBroken, settleLayout } from '../lib/media'

type Phase = 'wait' | 'shown' | 'failed'

type Props = Omit<ComponentPropsWithoutRef<'img'>, 'src' | 'onLoad' | 'onError'> & {
  /** A path under `public/` (or an absolute URL), resolved against the deploy's base path. */
  path: string
  /** Shown in place of the image if it fails, instead of the browser's broken-image icon. */
  fallback?: ReactNode
}

/**
 * Every photograph goes through here.
 *
 * - The URL comes from `mediaSrc`, so it carries the base path (GitHub Pages serves the site
 *   from /<repo>/).
 * - It fades in only once the image has loaded *and* decoded, so a plate that is already on
 *   screen (a section that has revealed, a card that has opened) never shows a half-painted
 *   frame. The fade also signals `settleLayout`, so ScrollTrigger re-measures.
 * - If the request fails, or "loads" with nothing to decode (an HTML error page served under an
 *   image URL), it logs the resolved URL, the natural size, the base path and the page, then
 *   shows `fallback`.
 *
 * The image fills its box (`h-full w-full object-cover` at the call sites). The box reserves
 * its own size (an `aspect-*` ratio or a fixed height), so neither waiting nor failing
 * collapses the layout.
 */
export function Photo({ path, fallback = null, className = '', loading = 'lazy', decoding = 'async', ...rest }: Props) {
  const src = mediaSrc(path)
  const [phase, setPhase] = useState<Phase>('wait')
  const [seen, setSeen] = useState(src)
  // A new source starts over.
  if (seen !== src) {
    setSeen(src)
    setPhase('wait')
  }

  const fail = (img: HTMLImageElement) => {
    reportBroken(img)
    setPhase('failed')
    settleLayout()
  }
  const show = (img: HTMLImageElement) => {
    // Only an SVG without an intrinsic size may legitimately decode to 0×0.
    if (img.naturalWidth === 0 && !/\.svg(?:[?#]|$)/i.test(src)) return fail(img)
    const reveal = () => {
      setPhase('shown')
      settleLayout()
    }
    img.decode().then(reveal, () => (img.naturalWidth > 0 ? reveal() : fail(img)))
  }

  if (phase === 'failed') return <>{fallback}</>
  return (
    <img
      key={src}
      src={src}
      loading={loading}
      decoding={decoding}
      onLoad={(e) => show(e.currentTarget)}
      onError={(e) => fail(e.currentTarget)}
      data-loaded={phase === 'shown' ? 'true' : undefined}
      className={`transition-opacity duration-700 ease-lux motion-reduce:transition-none ${phase === 'shown' ? 'opacity-100' : 'opacity-0'} ${className}`}
      {...rest}
    />
  )
}
