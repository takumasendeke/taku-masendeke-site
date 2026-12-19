import { BookOpen, Camera, Compass, Dumbbell, RadioTower, type LucideIcon } from 'lucide-react'
import type { Segment } from '../data'
import { mediaSrc } from './Plate'

const ICON: Record<Segment['id'], LucideIcon> = { career: RadioTower, sport: Dumbbell, story: BookOpen, stream: Camera, worldview: Compass }

/** A part's photograph, or a quiet placeholder that asks for one. */
export function SegmentImage({ s, className = '' }: { s: Segment; className?: string }) {
  const src = mediaSrc(s.image)
  if (src) return <img src={src} alt={s.imageAlt} loading="lazy" decoding="async" style={s.imagePosition ? { objectPosition: s.imagePosition } : undefined} className={`h-full w-full object-cover ${className}`} />
  const Icon = ICON[s.id]
  return (
    <div role="img" aria-label={`${s.title} — photograph to add`} className={`relative flex h-full w-full flex-col items-center justify-center gap-4 bg-surface-2 ${className}`} style={{ backgroundImage: 'radial-gradient(80% 60% at 50% 115%, rgba(43,59,255,0.22), transparent 70%)' }}>
      <Icon className="h-14 w-14 text-fg/35" strokeWidth={1} />
      <span className="label !text-faint">Photograph to follow</span>
    </div>
  )
}
