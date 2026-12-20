import type { StreamEntry } from '../data'

export function mediaSrc(path?: string) {
  if (!path) return ''
  return /^https?:/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

export const ASPECT: Record<StreamEntry['aspect'], string> = { '4:5': '4 / 5', '3:4': '3 / 4', '4:3': '4 / 3', '16:9': '16 / 9' }

/** Photograph, or an engraved studio plate until one is added. */
export function Plate({ entry, index }: { entry: StreamEntry; index: number }) {
  const src = mediaSrc(entry.image)
  if (src) return <img src={src} alt={entry.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
  return (
    <div
      role="img"
      aria-label={`${entry.title} — photograph to add`}
      className="relative h-full w-full bg-surface"
      style={{
        backgroundImage:
          'radial-gradient(80% 60% at 50% 110%, rgba(43,59,255,0.16), transparent 70%), repeating-linear-gradient(90deg, rgba(14,15,18,0.025) 0 1px, transparent 1px 3px)',
      }}
    >
      <span className="mono absolute left-4 top-4 text-[10px] tracking-[0.15em] text-faint">PLATE {String(index).padStart(3, '0')}</span>
      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
        <span className="label !text-faint">Photograph to follow</span>
      </span>
    </div>
  )
}
