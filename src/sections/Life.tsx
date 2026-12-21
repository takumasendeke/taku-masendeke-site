import type { Mode } from '../lib/useHashRoute'
import { Archive } from './Archive'
import { LifeHero } from './LifeHero'
import { Segments } from './Segments'
import { Sport } from './Sport'
import { Stream } from './Stream'

/**
 * The Life page, a lazy chunk: the poster landing, the three parts side by side, then Sport, the
 * Life story and the Stream, on the paper side of the palette (`data-theme="life"`), with Life's
 * wide display face and its colours (`.life` in src/index.css).
 */
export function Life({ anchor, onNavigate }: { anchor?: string; onNavigate: (m: Mode, anchor?: string) => void }) {
  return (
    <div className="life">
      <LifeHero onNavigate={onNavigate} />
      <Segments onNavigate={onNavigate} mode="life" />
      <Sport />
      <Archive anchor={anchor} />
      <Stream anchor={anchor} />
    </div>
  )
}
