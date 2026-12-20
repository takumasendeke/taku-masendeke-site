/**
 * The cover glass, broken into shards: a Voronoi fracture of the viewport, precomputed once per
 * screen shape. It is deterministic (a fixed seed), so scrolling back reassembles the same pane.
 *
 * World units: the viewport is the rectangle [-A/2, A/2] × [-0.5, 0.5] at z = 0 (A = aspect).
 *
 * The diagram is computed in a warped space, and cells that are round there come back shaped:
 *  - around the crack origin, distances are compressed radially (r → r^γ), so the shards there
 *    are wedges pointing at the impact;
 *  - toward the left and right edges the width is stretched (U = F(x)) and sheared (V = y + S(x)),
 *    so the shards there are tall angled slivers: reeded glass breaking along its flutes.
 * Seeds are denser over the portrait, and a small ring of them sits on the origin so the
 * fracture radiates from one point.
 *
 * Each cell is extruded into a thin slab of glass (a few thousandths of the screen height): a
 * front face at z = 0 (exactly the pane at rest), a back face at z = -thickness, and side walls.
 * Front and back are fans from the centroid, so every triangle has one outline edge, and its
 * distance to that edge (`face.x`) is an affine function the GPU interpolates exactly: the
 * shader draws the hairline crack, rolls the micro-chamfer and deepens the thickness map from it.
 */

export type Shards = {
  /** Vertices. */
  count: number
  /** Shards. */
  pieces: number
  /** xyz, relative to the shard's pivot. */
  position: Float32Array
  /** xyz, in the shard's frame. */
  normal: Float32Array
  /** Where this point sits on screen at rest (0..1, origin bottom-left). */
  rest: Float32Array
  /** x: distance to the shard's outline (world units; large where the outline is the screen edge), y: 0 front · 1 back · 2 side. */
  face: Float32Array
  /** xyz: outward normal of that outline edge, in the shard's frame. */
  out: Float32Array
  /** xyz: the shard's pivot (centre of mass, mid-thickness), world. */
  pivot: Float32Array
  /** x: distance of the pivot from the crack origin (world), y: the same normalised 0..1, z, w: random 0..1. */
  shard: Float32Array
  /** xyz: tumble axis (unit), w: total spin (rad). */
  axis: Float32Array
  /** xy: drift direction (unit), z: drift distance (world). */
  drift: Float32Array
}

type P = [number, number]

function mulberry32(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

function area(poly: P[]) {
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    s += a[0] * b[1] - b[0] * a[1]
  }
  return s / 2
}

function centroid(poly: P[]): P {
  let cx = 0, cy = 0, s = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const k = a[0] * b[1] - b[0] * a[1]
    s += k
    cx += (a[0] + b[0]) * k
    cy += (a[1] + b[1]) * k
  }
  return [cx / (3 * s), cy / (3 * s)]
}

/** Keep the part of `poly` where dot(p - m, n) <= 0 (Sutherland–Hodgman, one plane). */
function clipHalf(poly: P[], m: P, n: P): P[] {
  const out: P[] = []
  const side = (p: P) => (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const da = side(a), db = side(b)
    if (da <= 0) out.push(a)
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db)
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return out
}

function dedupe(poly: P[]) {
  const out: P[] = []
  for (const p of poly) {
    const q = out[out.length - 1]
    if (!q || Math.abs(q[0] - p[0]) > 1e-9 || Math.abs(q[1] - p[1]) > 1e-9) out.push(p)
  }
  while (out.length > 1 && Math.abs(out[0][0] - out[out.length - 1][0]) <= 1e-9 && Math.abs(out[0][1] - out[out.length - 1][1]) <= 1e-9) out.pop()
  return out
}

export function buildShards(aspect: number, opts: { origin: P; count: number; thickness: number; seed?: number }): Shards {
  const A = aspect
  const half = A / 2
  const rand = mulberry32(opts.seed ?? 20051)
  const [ox, oy] = opts.origin

  // Stretch: F'(x) = 1 in the middle, rising to `edge` at the left and right edges.
  const e0 = 0.38
  const edge = A >= 1 ? 3.4 : 2.3
  const kf = (edge - 1) / (2 * (1 - e0))
  const sh = 0.07 * Math.min(1, A)
  const fwd = (x: number, y: number): P => {
    const xh = x / half, a = Math.abs(xh), e = Math.max(0, a - e0)
    return [(xh + Math.sign(xh) * kf * e * e) * half, y + sh * xh * a]
  }
  const inv = (U: number, V: number): P => {
    const uh = U / half, a = Math.abs(uh)
    const xa = a <= e0 ? a : e0 + (-1 + Math.sqrt(1 + 4 * kf * (a - e0))) / (2 * kf)
    const xh = Math.sign(uh) * xa
    return [xh * half, V - sh * xh * xa]
  }
  // Radial compression around the origin, fading out by r1: r' = r1 · f(r / r1).
  const r1 = 0.5, gamma = 0.55
  const fr = (t: number) => {
    const w = t <= 0.45 ? 0 : t >= 1 ? 1 : ((t - 0.45) / 0.55) ** 2 * (3 - 2 * ((t - 0.45) / 0.55))
    return t >= 1 ? t : (1 - w) * t ** gamma + w * t
  }
  const polar = (x: number, y: number, inverse: boolean): P => {
    const dx = x - ox, dy = y - oy, r = Math.hypot(dx, dy)
    if (r >= r1 || r < 1e-12) return [x, y]
    let to: number
    if (!inverse) to = r1 * fr(r / r1)
    else {
      // f is increasing on [0, 1]: bisect for f(t) = r / r1.
      let lo = 0, hi = 1
      const want = r / r1
      for (let k = 0; k < 48; k++) {
        const mid = (lo + hi) / 2
        if (fr(mid) < want) lo = mid
        else hi = mid
      }
      to = r1 * (lo + hi) / 2
    }
    return [ox + (dx / r) * to, oy + (dy / r) * to]
  }
  const warp = (x: number, y: number): P => {
    const [px, py] = polar(x, y, false)
    return fwd(px, py)
  }
  const unwarp = (U: number, V: number): P => {
    const [x, y] = inv(U, V)
    return polar(x, y, true)
  }
  // Area scale of the warp (|det J|), for spacing seeds evenly in real space.
  const jac = (x: number, y: number) => {
    const h = 1e-4
    const a = warp(x + h, y), b = warp(x - h, y), c = warp(x, y + h), d = warp(x, y - h)
    return Math.abs((a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0])) / (4 * h * h)
  }

  // Density: heavier over the face, never empty at the edges.
  const sx = 0.22, sy = 0.28
  const rho = (x: number, y: number) => 0.3 + Math.exp(-(((x - ox) ** 2) / (2 * sx * sx) + ((y - oy) ** 2) / (2 * sy * sy)))
  const rhoMax = 1.3
  const sample = (): P => {
    for (;;) {
      const x = (rand() * 2 - 1) * half, y = rand() - 0.5
      if (rand() * rhoMax <= rho(x, y)) return [x, y]
    }
  }

  // Seeds: a ring on the origin, then weighted best-candidate sampling in the warped space
  // (the gap to the nearest seed, divided by the spacing wanted there).
  const seeds: P[] = []
  const ring = 5
  const r0 = 0.035 + rand() * 0.015
  const a0 = rand() * Math.PI * 2
  for (let i = 0; i < ring; i++) {
    const a = a0 + (i / ring) * Math.PI * 2 + (rand() - 0.5) * 0.5
    seeds.push([ox + Math.cos(a) * r0 * (0.8 + rand() * 0.4), oy + Math.sin(a) * r0 * (0.8 + rand() * 0.4)])
  }
  const mapped = seeds.map(([x, y]) => warp(x, y))
  while (seeds.length < opts.count) {
    let best: P | null = null, bestScore = -1
    for (let k = 0; k < 14; k++) {
      const c = sample()
      const m = warp(c[0], c[1])
      let d2 = Infinity
      for (const s of mapped) d2 = Math.min(d2, (s[0] - m[0]) ** 2 + (s[1] - m[1]) ** 2)
      const score = Math.sqrt(d2) / Math.sqrt(jac(c[0], c[1]) / rho(c[0], c[1]))
      if (score > bestScore) {
        bestScore = score
        best = c
      }
    }
    seeds.push(best!)
    mapped.push(warp(best![0], best![1]))
  }

  // Voronoi cells in the warped space, mapped back and clipped to the screen.
  // A box around the warped screen (sampled, since the warp bulges it), with room to spare.
  let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity
  for (let i = 0; i <= 40; i++)
    for (let j = 0; j <= 40; j++) {
      const [U, V] = warp((i / 40 - 0.5) * A, j / 40 - 0.5)
      U0 = Math.min(U0, U); U1 = Math.max(U1, U); V0 = Math.min(V0, V); V1 = Math.max(V1, V)
    }
  const padU = (U1 - U0) * 0.1, padV = (V1 - V0) * 0.1
  U0 -= padU; U1 += padU; V0 -= padV; V1 += padV
  const screen: [P, P][] = [
    [[-half, 0], [-1, 0]],
    [[half, 0], [1, 0]],
    [[0, -0.5], [0, -1]],
    [[0, 0.5], [0, 1]],
  ]
  const onBorder = (a: P, b: P) =>
    (Math.abs(a[0] + half) < 1e-7 && Math.abs(b[0] + half) < 1e-7) ||
    (Math.abs(a[0] - half) < 1e-7 && Math.abs(b[0] - half) < 1e-7) ||
    (Math.abs(a[1] + 0.5) < 1e-7 && Math.abs(b[1] + 0.5) < 1e-7) ||
    (Math.abs(a[1] - 0.5) < 1e-7 && Math.abs(b[1] - 0.5) < 1e-7)

  const cells: P[][] = []
  for (let i = 0; i < mapped.length; i++) {
    const si = mapped[i]
    let poly: P[] = [[U0, V0], [U1, V0], [U1, V1], [U0, V1]]
    let reach = Infinity
    // Nearest first, so the cell shrinks fast and far seeds can be skipped.
    const order = mapped.map((s, j) => [j, (s[0] - si[0]) ** 2 + (s[1] - si[1]) ** 2] as const).sort((a, b) => a[1] - b[1])
    for (const [j, d2] of order) {
      if (j === i) continue
      if (d2 > 4 * reach * reach) break
      const sj = mapped[j]
      poly = clipHalf(poly, [(si[0] + sj[0]) / 2, (si[1] + sj[1]) / 2], [sj[0] - si[0], sj[1] - si[1]])
      if (poly.length < 3) break
      reach = 0
      for (const p of poly) reach = Math.max(reach, Math.hypot(p[0] - si[0], p[1] - si[1]))
    }
    if (poly.length < 3) continue
    let real = poly.map(([U, V]) => unwarp(U, V))
    for (const [m, n] of screen) {
      real = clipHalf(real, m, n)
      if (real.length < 3) break
    }
    real = dedupe(real)
    if (real.length < 3) continue
    // Snap the screen-edge points exactly onto the edge, so border edges are recognisable.
    real = real.map(([x, y]) => [Math.abs(x + half) < 1e-9 ? -half : Math.abs(x - half) < 1e-9 ? half : x, Math.abs(y + 0.5) < 1e-9 ? -0.5 : Math.abs(y - 0.5) < 1e-9 ? 0.5 : y] as P)
    const ar = area(real)
    if (Math.abs(ar) < 1e-7) continue
    if (ar < 0) real.reverse()
    cells.push(real)
  }

  // Build the slabs.
  const T = opts.thickness
  const maxDist = Math.max(...[[-half, -0.5], [half, -0.5], [-half, 0.5], [half, 0.5]].map(([x, y]) => Math.hypot(x - ox, y - oy)))
  let tris = 0
  for (const c of cells) tris += c.length * 4 // front + back fans, two per side wall
  const n = tris * 3
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), rest = new Float32Array(n * 2)
  const face = new Float32Array(n * 2), out = new Float32Array(n * 3), pivot = new Float32Array(n * 3)
  const shard = new Float32Array(n * 4), axis = new Float32Array(n * 4), drift = new Float32Array(n * 3)
  let v = 0

  const pieces = cells.map((poly) => {
    const c = centroid(poly)
    const d = Math.hypot(c[0] - ox, c[1] - oy)
    const per = [d, d / maxDist, rand(), rand()]
    let ax = rand() * 2 - 1, ay = rand() * 2 - 1, az = (rand() * 2 - 1) * 0.45
    const al = Math.hypot(ax, ay, az) || 1
    ax /= al; ay /= al; az /= al
    const spin = (1.4 + rand() * 2.4) * (rand() < 0.5 ? -1 : 1)
    let dx = c[0] - ox + (rand() - 0.5) * 0.12, dy = c[1] - oy + (rand() - 0.5) * 0.12
    const dl = Math.hypot(dx, dy) || 1
    dx /= dl; dy /= dl
    const far = 0.1 + 0.35 * per[1] + 0.12 * rand()
    return { poly, c, per, ax, ay, az, spin, dx, dy, far }
  })
  // Draw order: the shard that leaves last first. At any moment the shards that left earlier
  // are nearer the camera, so drawing in this order is back to front, and a shard fading out as
  // it reaches the camera blends over the ones behind it. (The scene's flight delay is
  // 0.18 + 0.5·shard.y + 0.05·shard.z.)
  const delay = (s: (typeof pieces)[number]) => 0.5 * s.per[1] + 0.05 * s.per[2]
  pieces.sort((a, b) => delay(b) - delay(a))

  for (const { poly, c, per, ax, ay, az, spin, dx, dy, far } of pieces) {
    const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, edgeDist: number, kind: number, ox2: number, oy2: number) => {
      position.set([x - c[0], y - c[1], z + T / 2], v * 3)
      normal.set([nx, ny, nz], v * 3)
      rest.set([x / A + 0.5, y + 0.5], v * 2)
      face.set([edgeDist, kind], v * 2)
      out.set([ox2, oy2, 0], v * 3)
      pivot.set([c[0], c[1], -T / 2], v * 3)
      shard.set(per, v * 4)
      axis.set([ax, ay, az, spin], v * 4)
      drift.set([dx, dy, far], v * 3)
      v++
    }

    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length]
      const ex = b[0] - a[0], ey = b[1] - a[1]
      const el = Math.hypot(ex, ey) || 1
      const nx = ey / el, ny = -ex / el // outward (the outline runs counter-clockwise)
      // Distance from the centroid to this edge's line; a screen-edge side carries no crack.
      const border = onBorder(a, b)
      const h = border ? 1 : Math.abs(cross(a, b, c)) / el
      const e = border ? 1 : 0
      // Front (z = 0) and back (z = -T) fans.
      put(c[0], c[1], 0, 0, 0, 1, h, 0, nx, ny)
      put(a[0], a[1], 0, 0, 0, 1, e, 0, nx, ny)
      put(b[0], b[1], 0, 0, 0, 1, e, 0, nx, ny)
      put(c[0], c[1], -T, 0, 0, -1, h, 1, nx, ny)
      put(b[0], b[1], -T, 0, 0, -1, e, 1, nx, ny)
      put(a[0], a[1], -T, 0, 0, -1, e, 1, nx, ny)
      // Side wall: (a front, a back, b back), (a front, b back, b front).
      put(a[0], a[1], 0, nx, ny, 0, 0, 2, nx, ny)
      put(a[0], a[1], -T, nx, ny, 0, 0, 2, nx, ny)
      put(b[0], b[1], -T, nx, ny, 0, 0, 2, nx, ny)
      put(a[0], a[1], 0, nx, ny, 0, 0, 2, nx, ny)
      put(b[0], b[1], -T, nx, ny, 0, 0, 2, nx, ny)
      put(b[0], b[1], 0, nx, ny, 0, 0, 2, nx, ny)
    }
  }

  return { count: v, pieces: cells.length, position, normal, rest, face, out, pivot, shard, axis, drift }
}
