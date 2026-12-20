import { BookOpen, Camera, Compass, Dumbbell, RadioTower, type LucideIcon } from 'lucide-react'
import type { Segment } from '../data'
import { Photo } from './Photo'

const ICON: Record<Segment['id'], LucideIcon> = { career: RadioTower, sport: Dumbbell, story: BookOpen, stream: Camera, worldview: Compass }

/** A part's photograph, or a quiet placeholder that asks for one (also shown if it fails to load). */
export function SegmentImage({ s, className = '' }: { s: Segment; className?: string }) {
  const Icon = ICON[s.id]
  const placeholder = (
    <div role="img" aria-label={`${s.title} — photograph to add`} className={`relative flex h-full w-full flex-col items-center justify-center gap-4 bg-surface-2 ${className}`} style={{ backgroundImage: 'radial-gradient(80% 60% at 50% 115%, rgba(43,59,255,0.22), transparent 70%)' }}>
      <Icon className="h-14 w-14 text-fg/35" strokeWidth={1} />
      <span className="label !text-faint">Photograph to follow</span>
    </div>
  )
  if (!s.image) return placeholder
  return <Photo path={s.image} alt={s.imageAlt} fallback={placeholder} style={s.imagePosition ? { objectPosition: s.imagePosition } : undefined} className={`h-full w-full object-cover ${className}`} />
}
