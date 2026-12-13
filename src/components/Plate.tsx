import { Camera, Cpu, Dumbbell, Sun } from 'lucide-react'
import type { StreamCategory, StreamEntry } from '../data'

const ICON: Record<StreamCategory, typeof Camera> = {
  Photography: Camera,
  'Training & Physique': Dumbbell,
  'Hardware & Lab': Cpu,
  Life: Sun,
}

// Muted, photographic tones — deliberately desaturated, never "AI gradient".
const TONES: Record<StreamCategory, [string, string]> = {
  Photography: ['#1c2330', '#0a0c10'],
  'Training & Physique': ['#2a1f1a', '#0d0a09'],
  'Hardware & Lab': ['#16231f', '#080c0b'],
  Life: ['#26221a', '#0c0b08'],
}

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

export const ASPECT: Record<StreamEntry['aspect'], string> = {
  '4:5': '4 / 5',
  '1:1': '1 / 1',
  '3:2': '3 / 2',
  '9:16': '9 / 16',
}

export function mediaSrc(path?: string) {
  if (!path) return ''
  return /^https?:/.test(path) ? path : `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`
}

/** Photo, or a quiet generated plate when no image has been added yet. */
export function Plate({ entry, className = '' }: { entry: StreamEntry; className?: string }) {
  const src = mediaSrc(entry.image)
  if (src)
    return <img src={src} alt={entry.title} loading="lazy" decoding="async" className={`h-full w-full object-cover ${className}`} />

  const Icon = ICON[entry.category]
  const [a, b] = TONES[entry.category]
  const h = hash(entry.id)
  const x = 20 + (h % 60)
  const y = 15 + ((h >> 3) % 50)
  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ background: `radial-gradient(120% 90% at ${x}% ${y}%, ${a}, ${b} 70%)` }}
      role="img"
      aria-label={`${entry.title} (photo to add)`}
    >
      <svg className="absolute inset-0 h-full w-full opacity-[0.18] mix-blend-overlay" aria-hidden>
        <filter id={`g-${entry.id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g-${entry.id})`} />
      </svg>
      <Icon className="absolute bottom-4 left-4 h-5 w-5 text-white/25" strokeWidth={1.5} />
    </div>
  )
}
