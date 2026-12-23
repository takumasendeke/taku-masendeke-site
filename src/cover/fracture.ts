/**
 * How the cover's reeded glass breaks. Precomputed once per screen shape from a fixed seed, so
 * scrolling back puts the very same pane together again.
 *
 * The glass is a row of vertical ribs, thinnest in the grooves between them, and that decides how it
 * breaks: a crack runs along a groove for as long as it can and snaps across a rib on a short
 * diagonal when it must. So every crack here is one of two things, a straight run in a groove or a
 * line from one side of a rib to the other, and every shard is a handful of neighbouring ribs, each
 * cut off at its own height: long splinters with their sides in the grooves and slanted tips.
 *
 * It breaks in the order glass does:
 *  1. **radial** cracks run out from the impact, bent toward the grooves, to the edges of the pane;
 *  2. a few **hoop** cracks link them (beside the impact a hoop is simply a groove). What lies
 *     between is a plate: cracked but still standing, each settling at its own slight angle;
 *  3. **snap** cracks break the plates up as they come away: small near the impact, long splinters
 *     further out, very mixed sizes throughout, plus chips from the crushed glass.
 *
 * World units: the screen is one unit tall, [-A/2, A/2] × [-0.5, 0.5] at z = 0 (A = aspect); grooves
 * lie at x = -A/2 + k · flute, exactly where the cover's shader draws them. The pane goes on a
 * little past the screen on every side.
 */

export type FractureInput = {
  /** Screen width / height. */
  aspect: number
  /** Width of a rib. */
  flute: number
  /** Where the glass is struck. */
  impact: [number, number]
  /** Glass at a groove, and how much a rib's crest stands proud of it. */
  thickness: number
  relief: number
  /** Loose chips, besides the shards. */
  chips: number
  seed?: number
}

/** What a vertex belongs to. */
export const FRONT = 0, BACK = 1, WALL = 2, CHIP = 3
/** Distance written where there is no crack. */
export const FAR = 9
/** RGBA texels per shard in `data`. */
export const TEXELS = 5

export type Fracture = {
  /** Shards (the first rows of `data`); the chips follow. */
  shards: number
  /** Rows in `data`: shards and chips. */
  rows: number
  /** xyz at rest, world, the ribs' relief included. */
  position: Float32Array
  /** xyz: outward normal in the shard's own frame (faces: flat; the shader adds the ribs). */
  normal: Float32Array
  /** x: row in `data`, y: FRONT · BACK · WALL · CHIP. */
  piece: Float32Array
  /** Distance to the crack at the left, right, below, above (FAR: none there). Walls: x runs 0 → 1 from front to back. */
  near: Float32Array
  /** When each of those cracks arrives, beyond the time the front takes to get this far from the impact */
  when: Float32Array
  /** Each crack's own number, 1 to 2: positive seen from one side, negative from the other (0: no crack). */
  lean: Float32Array
  /** When the shard on the other side has gone (or this one), so the edge stands against the open. Walls: x is their own. */
  bare: Float32Array
  index: Uint32Array
  /** The first `far` indices draw the far shards (rows below `near`); then come the near ones and the chips. */
  far: number
  nearRow: number
  /**
   * Per shard, TEXELS × RGBA:
   *  0  pivot xy · launch time · random 0..1
   *  1  velocity xyz · spin (rad per unit of time)
   *  2  spin axis xyz · size
   *  3  its plate: pivot xy · time it cracks loose · how far it lifts
   *  4  its plate: tilt, a small rotation vector · 0
   */
  data: Float32Array
}

/** When the crack front reaches a point at this distance from the impact (`reach`: the farthest corner). Mirrored in the shader. */
export const crackTime = (d: number, reach: number) => 0.015 + 0.115 * (d / reach) ** 0.8

/** One crack that divided the glass in two. */
type Split = { parent: Split | null; kind: 'radial' | 'hoop' | 'snap'; delay: number; launch: number; depth: number }
/** A piece of the pane: from rib `k`, for each rib the heights of its lower and upper end at the rib's left and right groove. */
type Piece = { k: number; bl: number[]; br: number[]; tl: number[]; tr: number[]; split: Split; plate: number }

function mulberry32(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A repeatable random number for a pair of shards: −1..1. */
function pairNoise(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

export function fracture({ aspect: A, flute: w, impact: [ix, iy], thickness: T, relief: H, chips, seed = 11 }: FractureInput): Fracture {
  const rnd = mulberry32(seed)
  const range = (a: number, b: number) => a + (b - a) * rnd()
  const flip = () => (rnd() < 0.5 ? -1 : 1)
  /** Roughly normal, mean 0, deviation 1. */
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.73

  // The pane, in ribs: k0 .. k1 - 1. Groove k is the left side of rib k.
  const k0 = -2
  const k1 = Math.ceil(A / w - 1e-6) + 2
  const X = (k: number) => -A / 2 + k * w
  const yb = -0.55, yt = 0.55
  const g0 = clamp(Math.round((ix + A / 2) / w), k0 + 3, k1 - 3) // the groove that is struck
  const gx = X(g0)
  const reach = Math.hypot(A / 2 + Math.abs(ix), 0.5 + Math.abs(iy))
  const near = (x: number, y: number) => Math.hypot(x - gx, y - iy)

  const VOID = w * 0.02 // no glass
  const NECK = w * 0.3 // ribs joined by less than this break apart

  /** The pieces a rib-by-rib outline really makes: apart wherever it closes up or hangs by a neck. */
  function pieces(k: number, bl: number[], br: number[], tl: number[], tr: number[], split: Split, plate: number): Piece[] {
    const out: Piece[] = []
    let cur: Piece | null = null
    for (let j = 0; j < bl.length; j++) {
      if (Math.max(tl[j] - bl[j], tr[j] - br[j]) < VOID) {
        cur = null
        continue
      }
      if (cur && Math.min(tr[j - 1], tl[j]) - Math.max(br[j - 1], bl[j]) < NECK) cur = null
      if (!cur) {
        cur = { k: k + j, bl: [], br: [], tl: [], tr: [], split, plate }
        out.push(cur)
      }
      cur.bl.push(bl[j])
      cur.br.push(br[j])
      cur.tl.push(tl[j])
      cur.tr.push(tr[j])
    }
    return out
  }

  /**
   * A crack that sets off from height y and follows `ideal` (its height at each groove), rib by rib:
   * across the rib on a short diagonal, then along the groove for whatever climb is left.
   */
  function follow(ribs: number, y: number, ideal: (n: number) => number, snap = 1) {
    const enter: number[] = [], leave: number[] = []
    for (let n = 1; n <= ribs; n++) {
      const goal = ideal(n)
      const most = w * range(0.45, 1.5) * snap
      const out = y + clamp(goal - y, -most, most) + w * range(-0.1, 0.1)
      enter.push(y)
      leave.push(out)
      const rest = goal - out
      y = Math.abs(rest) > w * 0.4 || rnd() < 0.22 ? out + rest * range(0.75, 1.1) : out
    }
    return { enter, leave }
  }

  /** Cut a piece along a crack given at each rib's left and right groove; it stops where it leaves the piece. */
  function cut(p: Piece, cl: number[], cr: number[], split: Split): Piece[] {
    const l = cl.map((c, j) => clamp(c, p.bl[j], p.tl[j]))
    const r = cr.map((c, j) => clamp(c, p.br[j], p.tr[j]))
    return [...pieces(p.k, l, r, p.tl, p.tr, split, p.plate), ...pieces(p.k, p.bl, p.br, l, r, split, p.plate)]
  }

  /** Cut a piece along groove g. */
  function part(p: Piece, g: number, split: Split): Piece[] {
    const n = g - p.k
    if (n <= 0 || n >= p.bl.length) return [p]
    const s = (a: number[], b: number[], c: number[], d: number[], k: number) => pieces(k, a, b, c, d, split, p.plate)
    return [
      ...s(p.bl.slice(0, n), p.br.slice(0, n), p.tl.slice(0, n), p.tr.slice(0, n), p.k),
      ...s(p.bl.slice(n), p.br.slice(n), p.tl.slice(n), p.tr.slice(n), g),
    ]
  }

  function measure(p: Piece) {
    let a = 0, cx = 0, cy = 0
    for (let j = 0; j < p.bl.length; j++) {
      const hl = p.tl[j] - p.bl[j], hr = p.tr[j] - p.br[j]
      const s = (w * (hl + hr)) / 2
      if (s <= 0) continue
      a += s
      cx += s * (X(p.k + j) + (w / 3) * ((hl + 2 * hr) / (hl + hr)))
      cy += s * ((p.bl[j] + p.tl[j] + p.br[j] + p.tr[j]) / 4)
    }
    return { a, x: cx / a, y: cy / a, h: a / (p.bl.length * w) }
  }

  const child = (parent: Split | null, kind: Split['kind'], delay: number): Split => ({ parent, kind, delay, launch: 9, depth: parent ? parent.depth + 1 : 0 })

  // 1. Radial cracks: an even star, turned a little toward the grooves, each wandering slightly.
  const star = child(null, 'radial', 0)
  const wide = A > 1
  const rays = wide ? 13 : 10
  const turn = range(0.1, 0.3)
  type Ray = { up: number; l: number[]; r: number[] }
  const right: Ray[] = [], left: Ray[] = []
  for (let i = 0; i < rays; i++) {
    let a = ((i + turn + range(-0.24, 0.24)) / rays) * Math.PI * 2
    a -= 0.3 * Math.sin(2 * (a + Math.PI / 2)) // toward ±90°
    const east = Math.cos(a) >= 0
    const up = Math.atan2(Math.sin(a), Math.abs(Math.cos(a)))
    if (Math.abs(up) > 1.5) continue // straight up or down: the struck groove itself
    const ribs = east ? k1 - g0 : g0 - k0
    const m = Math.tan(up) * w
    const bend = range(-0.12, 0.12), wave = range(0, 6.28), sway = w * range(0.15, 0.5)
    const { enter, leave } = follow(ribs, iy, (n) => iy + m * n * (1 + bend * (n / ribs)) + sway * Math.sin(wave + n * 0.7) * Math.min(1, n / 3))
    if (east) right.push({ up, l: enter, r: leave })
    else left.push({ up, l: leave.reverse(), r: enter.reverse() })
  }
  // Cracks do not cross: where two would, the later one stops in the other.
  for (const rs of [right, left]) {
    rs.sort((a, b) => a.up - b.up)
    const mid = rs.findIndex((r) => r.up >= 0)
    const bound = (r: Ray, by: Ray, f: (a: number, b: number) => number) => {
      r.l = r.l.map((y, j) => f(y, by.l[j]))
      r.r = r.r.map((y, j) => f(y, by.r[j]))
    }
    for (let i = Math.max(1, mid + 1); i < rs.length; i++) bound(rs[i], rs[i - 1], Math.max)
    for (let i = (mid < 0 ? rs.length : mid) - 1; i >= 0; i--) if (rs[i + 1]) bound(rs[i], rs[i + 1], Math.min)
    for (const r of rs) {
      r.l = r.l.map((y) => clamp(y, yb, yt))
      r.r = r.r.map((y) => clamp(y, yb, yt))
    }
  }

  let plates: Piece[] = []
  const flat = (n: number, y: number) => new Array<number>(n).fill(y)
  const wedge = (rs: Ray[], from: number, ribs: number) => {
    for (let i = 0; i + 1 < rs.length; i++) plates.push(...pieces(from, rs[i].l, rs[i].r, rs[i + 1].l, rs[i + 1].r, star, 0))
    return { lo: rs[0] ?? { l: flat(ribs, iy), r: flat(ribs, iy) }, hi: rs[rs.length - 1] ?? { l: flat(ribs, iy), r: flat(ribs, iy) } }
  }
  const L = wedge(left, k0, g0 - k0), R = wedge(right, g0, k1 - g0)
  // Above and below the star, parted along the struck groove.
  const upper = pieces(k0, [...L.hi.l, ...R.hi.l], [...L.hi.r, ...R.hi.r], flat(k1 - k0, yt), flat(k1 - k0, yt), star, 0)
  const lower = pieces(k0, flat(k1 - k0, yb), flat(k1 - k0, yb), [...L.lo.l, ...R.lo.l], [...L.lo.r, ...R.lo.r], star, 0)
  for (const p of [...upper, ...lower]) plates.push(...part(p, g0, star))

  // 2. Hoop cracks, further apart the further out. Beside the impact a hoop is a groove; above and
  //    below it crosses the ribs.
  const hoops = [0.07, 0.17, 0.36, 0.66]
  for (const ring of hoops) {
    const next: Piece[] = []
    for (const p of plates) {
      const m = measure(p)
      const n = p.bl.length
      const dx = m.x - gx, dy = m.y - iy
      const len = Math.hypot(dx, dy) || 1
      const cx = dx / len, cy = dy / len
      const d = ring * range(0.78, 1.25)
      if (m.a < 0.6 * w * ring || rnd() < (ring > 0.3 ? 0.35 : 0.12)) {
        next.push(p)
        continue
      }
      const split = child(p.split, 'hoop', range(0.012, 0.04))
      if (Math.abs(cy) < 0.5) {
        next.push(...part(p, g0 + Math.round((d * cx) / w), split))
        continue
      }
      // Square to the ray through the piece, give or take.
      const lean = -cx / cy + range(-0.3, 0.3)
      const qx = gx + d * cx, qy = iy + d * cy
      const at = (g: number) => qy + lean * (X(g) - qx)
      const { enter, leave } = follow(n, at(p.k), (j) => at(p.k + j))
      next.push(...cut(p, enter, leave, split))
    }
    plates = next
  }
  plates.forEach((p, i) => (p.plate = i))

  // 3. Snap cracks: each plate down to splinters whose size grows with the distance from the impact.
  let shards: Piece[] = []
  const refine = (p: Piece, luck: number, depth: number) => {
    const m = measure(p)
    const n = p.bl.length
    const d = near(m.x, m.y)
    // How many ribs wide and how tall a piece may stay here.
    const ribs = (1 + 3 * d + 5 * d * d) * luck
    const tall = (0.035 + 0.3 * d + 0.55 * d * d) * (wide ? 1 : 0.92) * luck
    const fat = n / ribs, long = m.h / tall
    // The groove is the weak line, so a small piece does not keep one: two short ribs part along it.
    // And a squarish piece with both ends straight across is no shape for broken glass: it snaps
    // corner to corner.
    const pair = n === 2 && m.h < 3.4 * w
    const flat = (a: number[], b: number[]) => Math.abs(b[n - 1] - a[0]) < 0.4 * n * w
    const brick = n > 2 && n < 6 && m.h < 2.4 * n * w && m.h > 0.6 * n * w && flat(p.bl, p.br) && flat(p.tl, p.tr)
    if (depth > 11 || m.a < 0.5 * w * w || (!pair && !brick && ((fat < 1.35 && long < 1.35) || (n === 1 && long < 1.35)))) {
      shards.push(p)
      return
    }
    const split = child(p.split, 'snap', 0)
    let bits: Piece[]
    if (pair) bits = part(p, p.k + 1, split)
    else if (brick) {
      const slope = ((m.h * range(0.75, 1)) / n) * flip()
      const at = (i: number) => m.y + slope * (i - n / 2)
      bits = cut(p, p.bl.map((_, i) => at(i)), p.bl.map((_, i) => at(i + 1)), split)
    } else if (n > 1 && (fat > long || m.h < w)) {
      const g = p.k + clamp(Math.round(n * range(0.3, 0.7)), 1, n - 1)
      const j = g - p.k
      if (rnd() < 0.5 && m.h > 3 * w) {
        // Up (or down) the groove for a while, then off across the ribs to one side.
        const east = rnd() < 0.5
        const lo = Math.max(p.br[j - 1], p.bl[j]), hi = Math.min(p.tr[j - 1], p.tl[j])
        const y = lo + (hi - lo) * range(0.3, 0.75)
        const slope = w * range(0.4, 2.6) * flip()
        const under = rnd() < 0.5 // which part keeps the rest of the ribs
        const cl: number[] = [], cr: number[] = []
        for (let i = 0; i < n; i++) {
          const side = east ? i - j : j - 1 - i // ribs away from the groove
          if (side < 0) {
            cl.push(under ? p.bl[i] : p.tl[i])
            cr.push(under ? p.br[i] : p.tr[i])
          } else {
            const a = y + slope * side + w * range(-0.12, 0.12), b = y + slope * (side + 1)
            cl.push(east ? a : b)
            cr.push(east ? b : a)
          }
        }
        bits = cut(p, cl, cr, split)
      } else bits = part(p, g, split)
    } else {
      // Across: nearer the end that faces the impact, on a slant that leaves a point.
      const j = Math.floor(n / 2)
      const toward = m.y > iy ? range(0.28, 0.6) : range(0.4, 0.72)
      const lo = (p.bl[j] + p.br[j]) / 2, hi = (p.tl[j] + p.tr[j]) / 2
      const y = lo + (hi - lo) * toward
      const steep = n < 4 ? range(0.8, 3.4) : range(0.25, 1.9)
      const slope = w * steep * flip()
      const at = (i: number) => y + slope * (i - j - 0.5)
      const { enter, leave } = follow(n, at(0), at, 2.4)
      bits = cut(p, enter, leave, split)
    }
    if (bits.length < 2) {
      shards.push(p)
      return
    }
    for (const b of bits) refine(b, luck * Math.exp(0.24 * gauss()), depth + 1)
  }
  for (const p of plates) refine(p, Math.exp(0.25 * gauss()), 0)

  // How each shard moves. Time runs 0 → 1 with the scroll (scene.ts warps it a little).
  const rows = shards.length + chips
  const moves: number[][] = []
  const about = shards.map(measure)
  const plateAt = plates.map((p) => {
    const m = measure(p)
    const d = near(m.x, m.y)
    const loose = Math.exp(-d / 0.45)
    const tilt = 0.006 + 0.02 * loose
    return { x: m.x, y: m.y, t: crackTime(d, reach) + 0.02, lift: range(-0.2, 1) * 0.006 * loose, tilt: [gauss() * tilt, gauss() * tilt, gauss() * tilt * 0.12] }
  })
  shards.forEach((p, i) => {
    const m = about[i]
    const dx = m.x - gx, dy = m.y - iy
    const d = Math.hypot(dx, dy)
    const nx = dx / (d || 1), ny = dy / (d || 1)
    const size = Math.sqrt(m.a)
    // Struck glass goes first, thrown at the viewer; then what hung above the hole, then the
    // sides, and last what still stands on the lower frame.
    const blast = Math.exp(-((d / 0.24) ** 2))
    const out = smoothstep(0.08, reach, d)
    const hang = 0.5 - 0.5 * ny
    const launch = 0.18 + 0.03 * rnd() * (1 - blast) + 0.3 * out * (0.72 + 0.42 * hang) + 0.05 * rnd() * out
    const push = 1.1 * Math.exp(-d / 0.3)
    const vx = nx * (0.25 + push * range(0.5, 1.1)) + range(-0.15, 0.15)
    const vy = ny * (0.1 + push * range(0.4, 1)) + 0.5 * push + range(-0.1, 0.1)
    const vz = 0.35 + 4.2 * Math.exp(-d / 0.22) * range(0.55, 1.15) + range(0, 0.9)
    // Pushed at the edge nearest the impact, a shard turns about the line square to its ray; a
    // splinter turns most easily about its own length, so it swings like a blind.
    const slim = clamp(m.h / (p.bl.length * w) / 5, 0, 1)
    let ax = -ny * (1 - 0.55 * slim) + range(-0.3, 0.3)
    let ay = nx * (1 + 0.8 * slim) + range(-0.35, 0.35) + 0.35 * slim * flip()
    let az = range(-0.22, 0.22) * (1 + 2.4 * out) // what falls from the sides swings by its last corner
    const an = Math.hypot(ax, ay, az) || 1
    ax /= an
    ay /= an
    az /= an
    const spin = range(2.2, 5.2 + 2.6 * out) * (0.55 + 0.05 / (size + 0.03)) * (0.7 + 0.8 * blast)
    const plate = plateAt[p.plate]
    moves.push([m.x, m.y, launch, rnd(), vx, vy, vz, spin, ax, ay, az, size, plate.x, plate.y, plate.t, plate.lift, ...plate.tilt, 0])
    for (let s: Split | null = p.split; s; s = s.parent) s.launch = Math.min(s.launch, launch)
  })

  // Far to near: the ones flung hardest at the viewer are drawn last, so their soft edges blend over
  // what is behind them, and they alone (from `near` on) look through other shards.
  const order = shards.map((_, i) => i).sort((a, b) => moves[a][6] - moves[b][6])
  shards = order.map((i) => shards[i])
  const data = new Float32Array(rows * TEXELS * 4)
  order.forEach((i, row) => data.set(moves[i], row * TEXELS * 4))
  const nearRow = Math.round(shards.length * 0.5)
  let farIndices = 0

  /** The crack that parted two shards. */
  const parted = (a: number, b: number): Split => {
    let s = shards[a].split, t = shards[b].split
    while (s !== t) {
      if (s.depth >= t.depth) s = s.parent!
      else t = t.parent!
    }
    return s
  }

  // The mesh.
  const NONE = [FAR, FAR, FAR, FAR], ZERO = [0, 0, 0, 0]
  const pos: number[] = [], nor: number[] = [], pce: number[] = [], nr: number[] = [], wh: number[] = [], ln: number[] = [], br: number[] = [], idx: number[] = []
  const vert = (x: number, y: number, z: number, nx: number, ny: number, nz: number, row: number, kind: number, a: number[], b = NONE, c = ZERO, d = NONE) => {
    pos.push(x, y, z)
    nor.push(nx, ny, nz)
    pce.push(row, kind)
    nr.push(a[0], a[1], a[2], a[3])
    wh.push(b[0], b[1], b[2], b[3])
    ln.push(c[0], c[1], c[2], c[3])
    br.push(d[0], d[1], d[2], d[3])
    return pos.length / 3 - 1
  }
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d)

  // Who stands where in each rib, bottom to top.
  type Cell = { s: number; j: number }
  const stacks: Cell[][] = Array.from({ length: k1 - k0 }, () => [])
  shards.forEach((p, s) => p.bl.forEach((_, j) => stacks[p.k + j - k0].push({ s, j })))
  for (const st of stacks) st.sort((a, b) => shards[a.s].bl[a.j] + shards[a.s].br[a.j] - shards[b.s].bl[b.j] - shards[b.s].br[b.j])
  // Splinters too thin to be glass were dropped along the way: the piece above closes the gap, so
  // that two neighbours always meet in the very same line.
  for (const st of stacks) {
    for (let i = 1; i < st.length; i++) {
      const a = st[i - 1], b = st[i]
      shards[b.s].bl[b.j] = shards[a.s].tl[a.j]
      shards[b.s].br[b.j] = shards[a.s].tr[a.j]
    }
  }

  const SEG = 4 // facets across a rib
  /** When and how a crack between shards a and b shows, seen from a, and when its fracture faces are laid bare. */
  const edge = (a: number, b: number, x: number, y: number) => {
    if (b < 0) return { when: 9, lean: 0, bare: data[a * TEXELS * 4 + 2] }
    const s = parted(a, b)
    const lean = (1.5 + 0.5 * pairNoise(Math.min(a, b), Math.max(a, b))) * (a < b ? 1 : -1)
    const when = s.kind === 'snap' ? s.launch - 0.012 - crackTime(near(x, y), reach) : s.delay
    return { when, lean, bare: Math.min(data[a * TEXELS * 4 + 2], data[b * TEXELS * 4 + 2]) }
  }
  shards.forEach((p, s) => {
    if (s === nearRow) farIndices = idx.length
    p.bl.forEach((_, j) => {
      const k = p.k + j
      const xl = X(k), xr = X(k + 1)
      const bl = p.bl[j], br = p.br[j], tl = p.tl[j], tr = p.tr[j]
      const stack = stacks[k - k0]
      const at = stack.findIndex((c) => c.s === s && c.j === j)
      const below = at > 0 ? stack[at - 1].s : -1
      const above = at + 1 < stack.length ? stack[at + 1].s : -1

      // Where the neighbours across each groove end, as fractions of this side's height.
      const sides = [-1, 1].map((dir) => {
        const other = stacks[k + dir - k0] ?? []
        const y0 = dir < 0 ? bl : br, y1 = dir < 0 ? tl : tr
        const runs: { a: number; b: number; s: number }[] = []
        for (const c of other) {
          const q = shards[c.s]
          const a = Math.max(y0, dir < 0 ? q.br[c.j] : q.bl[c.j]), b = Math.min(y1, dir < 0 ? q.tr[c.j] : q.tl[c.j])
          if (b - a > w * 0.004) runs.push({ a: (a - y0) / (y1 - y0), b: (b - y0) / (y1 - y0), s: c.s })
        }
        return runs
      })
      const cuts = [0, 1]
      for (const runs of sides) for (const r of runs) for (const t of [r.a, r.b]) if (cuts.every((c) => Math.abs(c - t) > 0.004)) cuts.push(t)
      cuts.sort((a, b) => a - b)

      const slopeB = (br - bl) / w, slopeT = (tr - tl) / w
      const cosB = 1 / Math.hypot(1, slopeB), cosT = 1 / Math.hypot(1, slopeT)
      const xm = (xl + xr) / 2
      const eb = edge(s, below, xm, (bl + br) / 2), et = edge(s, above, xm, (tl + tr) / 2)

      for (let i = 0; i + 1 < cuts.length; i++) {
        const t0 = cuts[i], t1 = cuts[i + 1], tm = (t0 + t1) / 2
        const yl0 = bl + (tl - bl) * t0, yl1 = bl + (tl - bl) * t1
        const yr0 = br + (tr - br) * t0, yr1 = br + (tr - br) * t1
        const who = (runs: { a: number; b: number; s: number }[]) => runs.find((r) => tm >= r.a - 0.004 && tm <= r.b + 0.004)?.s ?? -1
        const wl = who(sides[0]), wr = who(sides[1])
        const el = wl === s ? null : edge(s, wl, xl, (yl0 + yl1) / 2), er = wr === s ? null : edge(s, wr, xr, (yr0 + yr1) / 2)
        const when = [el?.when ?? 9, er?.when ?? 9, eb.when, et.when]
        const lean = [el?.lean ?? 0, er?.lean ?? 0, eb.lean, et.lean]
        const bare = [el?.bare ?? 9, er?.bare ?? 9, eb.bare, et.bare]
        const dist = (f: number, y: number) => [
          el ? f * w : FAR,
          er ? (1 - f) * w : FAR,
          Math.max(0, (y - (bl + (br - bl) * f)) * cosB),
          Math.max(0, (tl + (tr - tl) * f - y) * cosT),
        ]
        // Front (ribbed) and back (flat).
        let fa = -1, fb = -1
        for (let q = 0; q <= SEG; q++) {
          const f = q / SEG
          const x = xl + w * f, y0 = yl0 + (yr0 - yl0) * f, y1 = yl1 + (yr1 - yl1) * f
          const z = H * (1 - (2 * f - 1) ** 2)
          const a = vert(x, y0, z, 0, 0, 1, s, FRONT, dist(f, y0), when, lean, bare)
          const b = vert(x, y1, z, 0, 0, 1, s, FRONT, dist(f, y1), when, lean, bare)
          if (q) quad(fa, a, b, fb)
          fa = a
          fb = b
        }
        const back = [vert(xl, yl0, -T, 0, 0, -1, s, BACK, dist(0, yl0), when, lean, bare), vert(xr, yr0, -T, 0, 0, -1, s, BACK, dist(1, yr0), when, lean, bare), vert(xr, yr1, -T, 0, 0, -1, s, BACK, dist(1, yr1), when, lean, bare), vert(xl, yl1, -T, 0, 0, -1, s, BACK, dist(0, yl1), when, lean, bare)]
        quad(back[3], back[2], back[1], back[0])
        // Fracture walls along the grooves.
        const side = (x: number, y0: number, y1: number, dir: number, t: number) => {
          if (y1 - y0 < w * 0.01) return
          const at = [t, t, t, t]
          const a = vert(x, y0, 0, dir, 0, 0, s, WALL, [0, y0, FAR, FAR], NONE, ZERO, at), b = vert(x, y0, -T, dir, 0, 0, s, WALL, [1, y0, FAR, FAR], NONE, ZERO, at)
          const c = vert(x, y1, -T, dir, 0, 0, s, WALL, [1, y1, FAR, FAR], NONE, ZERO, at), d = vert(x, y1, 0, dir, 0, 0, s, WALL, [0, y1, FAR, FAR], NONE, ZERO, at)
          if (dir > 0) quad(a, b, c, d)
          else quad(d, c, b, a)
        }
        if (el) side(xl, yl0, yl1, -1, el.bare)
        if (er) side(xr, yr0, yr1, 1, er.bare)
      }
      // Fracture walls across the rib, following its curve.
      const across = (y0: number, y1: number, slope: number, cos: number, dir: number, t: number) => {
        const at = [t, t, t, t]
        let pa = -1, pb = -1
        for (let q = 0; q <= SEG; q++) {
          const f = q / SEG
          const x = xl + w * f, y = y0 + (y1 - y0) * f, z = H * (1 - (2 * f - 1) ** 2)
          const nx = -slope * cos * dir, ny = cos * dir
          const a = vert(x, y, z, nx, ny, 0, s, WALL, [0, x, FAR, FAR], NONE, ZERO, at), b = vert(x, y, -T, nx, ny, 0, s, WALL, [1, x, FAR, FAR], NONE, ZERO, at)
          if (q) {
            if (dir > 0) quad(pa, a, b, pb)
            else quad(pb, b, a, pa)
          }
          pa = a
          pb = b
        }
      }
      across(bl, br, slopeB, cosB, -1, eb.bare)
      across(tl, tr, slopeT, cosT, 1, et.bare)
    })
  })

  // Chips: small wedges of crushed glass, most from the impact, the rest from the cracks as they open.
  const CORNERS = [[0, 1, 2], [0, 3, 1], [1, 3, 2], [2, 3, 0]]
  for (let i = 0; i < chips; i++) {
    const row = shards.length + i
    const crushed = i < chips * 0.55
    let x: number, y: number, launch: number
    if (crushed) {
      const a = range(0, Math.PI * 2), r = 0.14 * rnd() ** 0.8
      x = gx + Math.cos(a) * r
      y = iy + Math.sin(a) * r * 1.3
      launch = 0.178 + 0.03 * rnd() + r * 0.15
    } else {
      const s = Math.floor(rnd() * shards.length)
      const p = shards[s], j = Math.floor(rnd() * p.bl.length)
      const top = rnd() < 0.5
      x = X(p.k + j) + w * rnd()
      y = top ? (p.tl[j] + p.tr[j]) / 2 : (p.bl[j] + p.br[j]) / 2
      launch = data[s * TEXELS * 4 + 2] + 0.01 * rnd()
    }
    const d = near(x, y)
    const nx = (x - gx) / (d || 1), ny = (y - iy) / (d || 1)
    const size = w * (crushed ? range(0.05, 0.24) : range(0.04, 0.15)) * (rnd() < 0.12 ? 1.8 : 1)
    const fast = crushed ? range(0.5, 1) : 0.25 * rnd()
    const ax = gauss(), ay = gauss(), az = gauss(), an = Math.hypot(ax, ay, az) || 1
    data.set(
      [x, y, launch, rnd(), nx * 2.6 * fast + 0.3 * gauss(), ny * 2.2 * fast + 0.9 * fast + 0.2 * gauss(), 5.5 * fast * range(0.2, 1) + range(0, 0.6), range(8, 26), ax / an, ay / an, az / an, size, x, y, 9, 0, 0, 0, 0, 0],
      row * TEXELS * 4,
    )
    const long = 1 + 2.2 * rnd() ** 3, slew = range(0, 6.28)
    const c = [0, 1, 2, 3].map((q) => {
      const a = (q / 3) * 6.283 + range(-0.7, 0.7), r = q < 3 ? size * range(0.5, 1.3) : size * range(0, 0.4)
      const u = Math.cos(a) * r * long, v = (Math.sin(a) * r) / Math.sqrt(long)
      return [x + u * Math.cos(slew) - v * Math.sin(slew), y + u * Math.sin(slew) + v * Math.cos(slew), q < 3 ? -T * 0.5 : -T * 0.5 + size * range(0.3, 0.8)]
    })
    const mx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, my = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4, mz = (c[0][2] + c[1][2] + c[2][2] + c[3][2]) / 4
    for (const f of CORNERS) {
      let [a, b, e] = f.map((q) => c[q])
      let n = normal(a, b, e)
      if (n[0] * (a[0] - mx) + n[1] * (a[1] - my) + n[2] * (a[2] - mz) < 0) {
        ;[b, e] = [e, b]
        n = normal(a, b, e)
      }
      const v = [a, b, e].map((q, n3) => vert(q[0], q[1], q[2], n[0], n[1], n[2], row, CHIP, [n3 === 0 ? 1 : 0, n3 === 1 ? 1 : 0, n3 === 2 ? 1 : 0, FAR]))
      idx.push(v[0], v[1], v[2])
    }
  }

  return {
    shards: shards.length,
    rows,
    position: new Float32Array(pos),
    normal: new Float32Array(nor),
    piece: new Float32Array(pce),
    near: new Float32Array(nr),
    when: new Float32Array(wh),
    lean: new Float32Array(ln),
    bare: new Float32Array(br),
    index: new Uint32Array(idx),
    far: farIndices,
    nearRow,
    data,
  }
}

function normal(a: number[], b: number[], c: number[]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const l = Math.hypot(n[0], n[1], n[2]) || 1
  return [n[0] / l, n[1] / l, n[2] / l]
}
