import { Fragment, useState } from 'react'

/** Small random tilts (degrees) for the strips; neighbours always differ so they read as angled to each other. */
function tilts(n: number) {
  const out: number[] = []
  while (out.length < n) {
    const a = +(Math.random() * 3.6 - 1.8).toFixed(2)
    const prev = out[out.length - 1]
    if (prev === undefined || (Math.abs(a - prev) >= 1 && Math.sign(a) !== Math.sign(prev))) out.push(a)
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
          <span className="whitespace-nowrap px-[0.45em] pt-[0.06em]">{t}</span>
          <span className="h-[0.16em] w-[0.16em] shrink-0 rounded-full bg-canvas" />
        </Fragment>
      ))}
    </div>
  )
  return (
    <div className="relative left-1/2 w-[130vw] -translate-x-1/2 bg-fg py-[0.14em] text-canvas" style={{ rotate: `${tilt}deg` }}>
      <div className="ticker-track flex w-max" data-dir={dir} style={{ ['--ticker-s' as string]: `${70 + items.join('').length * 0.4}s` }}>
        {half()}
        {half()}
      </div>
    </div>
  )
}

/** Three strips in the page's ink (off-white on the dark Engineer page), gently tilted against each other, with phrases in the ground's colour drifting left, right, left. */
export function Ticker({ rows }: { rows: string[][] }) {
  const [t] = useState(() => tilts(rows.length))
  return (
    <div className="overflow-x-clip py-[max(1.5rem,3vw)] print:hidden">
      <ul className="sr-only">
        {rows.flat().map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      {rows.map((items, i) => {
        // Gap so neighbouring strips never touch at the screen edges: half the viewport × the difference in slope.
        const gap = i === 0 ? '0px' : `calc(66vw * ${Math.abs(Math.tan(rad(t[i])) - Math.tan(rad(t[i - 1]))).toFixed(4)} + 12px)`
        return (
          <div key={i} style={{ marginTop: gap }} className="ticker-face text-[clamp(2rem,min(4.6vw,7vh),4.8rem)]" aria-hidden>
            <Row items={items} dir={i % 2 ? 'right' : 'left'} tilt={t[i]} />
          </div>
        )
      })}
    </div>
  )
}
