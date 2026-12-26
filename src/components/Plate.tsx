import type { StreamEntry } from '../data'
import { Photo } from './Photo'

/** Photograph, or an engraved studio plate until one is added (or if it fails to load). */
export function Plate({ entry, index }: { entry: StreamEntry; index: number }) {
  const placeholder = (
    <div
      role="img"
      aria-label={`${entry.title} — photograph to add`}
      className="relative h-full w-full bg-surface"
      style={{
        backgroundImage:
          'radial-gradient(80% 60% at 50% 110%, rgba(43,59,255,0.16), transparent 70%), repeating-linear-gradient(90deg, rgba(14,15,18,0.025) 0 1px, transparent 1px 3px)',
      }}
    >
      <span className="mono absolute left-4 top-4 text-[12px] tracking-[0.15em] text-faint">PLATE {String(index).padStart(3, '0')}</span>
      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
        <span className="label !text-faint">Photograph to follow</span>
      </span>
    </div>
  )
  if (!entry.image) return placeholder
  return <Photo path={entry.image} alt={entry.title} fallback={placeholder} className="h-full w-full object-cover" />
}
