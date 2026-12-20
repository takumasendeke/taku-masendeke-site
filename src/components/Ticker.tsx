import { Fragment, useState } from 'react'

/** Small random tilts (degrees) for the strips; neighbours always differ so they read as angled to each other. */
function tilts(n: number) {
  const out: number[] = []
  while (out.length < n) {
    const a = +(Math.random() * 4.4 - 2.2).toFixed(2)
    const prev = out[out.length - 1]
    if (prev === undefined || (Math.abs(a - prev) >= 1.2 && Math.sign(a) !== Math.sign(prev))) out.push(a)
  }
  return out
}

const rad = (d: number) => (d * Math.PI) / 180

function Row({ items, dir, tilt }: { items: string[]; dir: 'left' | 'right'; tilt: number }) {
  // Repeat the phrases enough to overfill a wide screen, then twice over for a seamless loop.
  const run = Array.from({ length: 4 }, () => items).flat()
  const half = () => (
    <div className="flex shrink-0 items-center">
      {run.map((t, i) => (
        <Fragment key={i}>
          <span className="whitespace-nowrap px-6 md:px-9">{t}</span>
          <span className="h-2 w-2 shrink-0 rounded-full bg-accent md:h-2.5 md:w-2.5" />
        </Fragment>
      ))}
    </div>
  )
  return (
    <div className="relative left-1/2 w-[130vw] -translate-x-1/2 bg-night py-4 text-white md:py-6" style={{ rotate: `${tilt}deg` }}>
      <div className="ticker-track flex w-max" data-dir={dir} style={{ ['--ticker-s' as string]: `${70 + items.join('').length * 0.4}s` }}>
        {half()}
        {half()}
      </div>
    </div>
  )
}

/** Three black strips, gently tilted against each other, with white phrases drifting left, right, left. */
export function Ticker({ rows }: { rows: string[][] }) {
  const [t] = useState(() => tilts(rows.length))
  return (
    <div className="overflow-x-clip py-[6vw]">
      <ul className="sr-only">
        {rows.flat().map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      {rows.map((items, i) => {
        // Gap so neighbouring strips never touch at the screen edges: half the viewport × the difference in slope.
        const gap = i === 0 ? '0px' : `calc(66vw * ${Math.abs(Math.tan(rad(t[i])) - Math.tan(rad(t[i - 1]))).toFixed(4)} + 14px)`
        return (
          <div key={i} style={{ marginTop: gap }} className="serif text-[clamp(1.25rem,2.6vw,2.4rem)] leading-none" aria-hidden>
            <Row items={items} dir={i % 2 ? 'right' : 'left'} tilt={t[i]} />
          </div>
        )
      })}
    </div>
  )
}
