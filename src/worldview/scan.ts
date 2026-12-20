/**
 * The LiDAR bake: from the portrait's pixels, three maps at the sample grid's resolution (the
 * portrait drawn at 384 × 216):
 *
 *   mask   0..1  the subject (1) against the wall (0), edges softened
 *   depth  0..1  how far forward a point stands (1 = nearest: the face)
 *   inten  0..1  the return's brightness: the depth relief softly shaded (lit from the upper
 *                left), local contrast (the features) and luminance equalised over the subject,
 *                so the face reads as clearly as the shirt whatever their tones
 *
 * The portrait stands against a pale, almost uniform wall. The wall is modelled as a smooth
 * colour field (a quadratic fitted to the side and top edges); the subject is whatever differs
 * from it in lightness or, weighted three times, in tint (a pale shirt differs from a pale wall
 * mostly in tint), then closed, with every hole the edges cannot reach through wall pixels
 * filled. Depth is a rounded silhouette (distance inside the outline), a head ellipsoid around
 * the eyes and a little shading relief.
 *
 * Pure array work, no DOM: about 20 ms on a laptop. Each step matches the prototype it was tuned
 * on (numpy, same radii and weights).
 */

export const SCAN_W = 384
export const SCAN_H = 216

export type Scan = { w: number; h: number; mask: Float32Array; depth: Float32Array; inten: Float32Array }

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)

/** Box blur, radius r, edge-clamped, `passes` times (three passes ≈ a Gaussian). */
function blur(src: Float32Array, w: number, h: number, r: number, passes: number) {
  const a = Float32Array.from(src)
  if (r <= 0) return a
  const b = new Float32Array(src.length)
  const n = 2 * r + 1
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const row = y * w
      let acc = 0
      for (let k = -r; k <= r; k++) acc += a[row + clamp(k, 0, w - 1)]
      for (let x = 0; x < w; x++) {
        b[row + x] = acc / n
        acc += a[row + Math.min(x + r + 1, w - 1)] - a[row + Math.max(x - r, 0)]
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let k = -r; k <= r; k++) acc += b[clamp(k, 0, h - 1) * w + x]
      for (let y = 0; y < h; y++) {
        a[y * w + x] = acc / n
        acc += b[Math.min(y + r + 1, h - 1) * w + x] - b[Math.max(y - r, 0) * w + x]
      }
    }
  }
  return a
}

/** Solve the 6 × 6 normal equations (Gaussian elimination, partial pivoting); rhs has 3 columns. */
function solve(M: number[][], rhs: number[][]) {
  const n = 6
  const A = M.map((r, i) => [...r, ...rhs[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    const d = A[c][c] || 1e-12
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = A[r][c] / d
      for (let k = c; k < n + 3; k++) A[r][k] -= f * A[c][k]
    }
  }
  return A.map((r, i) => [r[n] / (A[i][i] || 1e-12), r[n + 1] / (A[i][i] || 1e-12), r[n + 2] / (A[i][i] || 1e-12)])
}

/**
 * `rgba` is the portrait drawn at w × h (canvas ImageData). `eyes` is where the eyes are in the
 * photo (0..1 from the top-left), the centre of the head ellipsoid.
 */
export function bakeScan(rgba: Uint8ClampedArray, w: number, h: number, eyes: { x: number; y: number }): Scan {
  const N = w * h
  const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), L = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    R[i] = rgba[i * 4] / 255
    G[i] = rgba[i * 4 + 1] / 255
    B[i] = rgba[i * 4 + 2] / 255
    L[i] = 0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * B[i]
  }

  // 1. The wall as a smooth colour field: a quadratic in (u, v), fitted to the side and top bands.
  const band = new Uint8Array(N)
  const M = Array.from({ length: 6 }, () => new Array(6).fill(0))
  const rhs = Array.from({ length: 6 }, () => [0, 0, 0])
  const basis = new Float64Array(6)
  const fill = (x: number, y: number) => {
    const u = x / (w - 1), v = y / (h - 1)
    basis[0] = 1
    basis[1] = u
    basis[2] = v
    basis[3] = u * u
    basis[4] = v * v
    basis[5] = u * v
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!(x < w * 0.12 || x > w * 0.88 || y < h * 0.04)) continue
      const i = y * w + x
      band[i] = 1
      fill(x, y)
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) M[r][c] += basis[r] * basis[c]
        rhs[r][0] += basis[r] * R[i]
        rhs[r][1] += basis[r] * G[i]
        rhs[r][2] += basis[r] * B[i]
      }
    }
  const coef = solve(M, rhs)

  // Distance from the wall in lightness and opponent tint (tint weighted × 3).
  const dist = new Float32Array(N)
  const bandDist: number[] = []
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      fill(x, y)
      let br = 0, bg = 0, bb = 0
      for (let k = 0; k < 6; k++) {
        br += basis[k] * coef[k][0]
        bg += basis[k] * coef[k][1]
        bb += basis[k] * coef[k][2]
      }
      const i = y * w + x
      const dl = L[i] - (0.2126 * br + 0.7152 * bg + 0.0722 * bb)
      const d1 = B[i] - (R[i] + G[i]) / 2 - (bb - (br + bg) / 2)
      const d2 = R[i] - G[i] - (br - bg)
      dist[i] = Math.sqrt(dl * dl + 9 * d1 * d1 + 9 * d2 * d2)
      if (band[i]) bandDist.push(dist[i])
    }
  bandDist.sort((a, b) => a - b)
  const tau = Math.max(0.05, 4.5 * (bandDist[bandDist.length >> 1] ?? 0))

  // 2. Subject: far from the wall colour, or textured; closed; holes filled; softened.
  const grad = new Float32Array(N)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      grad[i] = (x < w - 1 ? Math.abs(L[i + 1] - L[i]) : 0) + (y < h - 1 ? Math.abs(L[i + w] - L[i]) : 0)
    }
  const sd = blur(dist, w, h, 1, 2), sg = blur(grad, w, h, 1, 2)
  const sub = new Float32Array(N)
  for (let i = 0; i < N; i++) sub[i] = sd[i] + 0.6 * sg[i] > tau ? 1 : 0
  const dil = blur(sub, w, h, 2, 1)
  for (let i = 0; i < N; i++) sub[i] = dil[i] > 1e-6 ? 1 : 0
  // The wall is what the top, left and right edges reach through non-subject pixels.
  const wall = new Uint8Array(N)
  const stack = new Int32Array(N)
  let top = 0
  const seed = (i: number) => {
    if (!wall[i] && !sub[i]) {
      wall[i] = 1
      stack[top++] = i
    }
  }
  for (let y = 0; y < h; y++) {
    seed(y * w)
    seed(y * w + w - 1)
  }
  for (let x = 0; x < w; x++) seed(x)
  while (top > 0) {
    const i = stack[--top]
    const x = i % w, y = (i - x) / w
    if (x > 0) seed(i - 1)
    if (x < w - 1) seed(i + 1)
    if (y > 0) seed(i - w)
    if (y < h - 1) seed(i + w)
  }
  for (let i = 0; i < N; i++) sub[i] = wall[i] ? 0 : 1
  const ero = blur(sub, w, h, 2, 1)
  for (let i = 0; i < N; i++) sub[i] = ero[i] > 1 - 1e-6 ? 1 : 0
  const mask = blur(sub, w, h, 1, 2)

  // 3. Depth: distance inside the outline (chamfer 1, √2) as a rounded edge, a head ellipsoid
  // around the face, and mild shading relief (lit forward, shadowed back) on the head.
  const dt = new Float32Array(N)
  for (let i = 0; i < N; i++) dt[i] = sub[i] ? 1e9 : 0
  const D2 = Math.SQRT2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!dt[i]) continue
      let v = dt[i]
      if (x > 0) v = Math.min(v, dt[i - 1] + 1)
      if (y > 0) {
        v = Math.min(v, dt[i - w] + 1)
        if (x > 0) v = Math.min(v, dt[i - w - 1] + D2)
        if (x < w - 1) v = Math.min(v, dt[i - w + 1] + D2)
      }
      dt[i] = v
    }
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x
      if (!dt[i]) continue
      let v = dt[i]
      if (x < w - 1) v = Math.min(v, dt[i + 1] + 1)
      if (y < h - 1) {
        v = Math.min(v, dt[i + w] + 1)
        if (x < w - 1) v = Math.min(v, dt[i + w + 1] + D2)
        if (x > 0) v = Math.min(v, dt[i + w - 1] + D2)
      }
      dt[i] = v
    }
  const lo = blur(L, w, h, 6, 3), hi = blur(L, w, h, 1, 2)
  const depth = new Float32Array(N)
  const rim = 0.09 * h
  const fx = eyes.x, fy = eyes.y + 0.06
  let top1 = 1e-6
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const dome = 1 - (1 - Math.min(dt[i] / rim, 1)) ** 2
      const du = (x / (w - 1) - fx) / 0.135, dv = (y / (h - 1) - fy) / 0.4
      const head = Math.sqrt(clamp(1 - du * du - dv * dv, 0, 1))
      const d = mask[i] * (0.42 * dome + 0.5 * head + 0.9 * (hi[i] - lo[i]) * head)
      depth[i] = d
      if (d > top1) top1 = d
    }
  for (let i = 0; i < N; i++) depth[i] = clamp(depth[i] / top1, 0, 1)

  // 4. Intensity: the relief, shaded (normals of the softened depth, light from the upper left
  // and in front), local contrast, and the rank of the luminance among subject pixels.
  const soft = blur(depth, w, h, 1, 2)
  const lx = -0.45, ly = 0.55, lz = 0.7, ln = Math.hypot(lx, ly, lz)
  const shade = new Float32Array(N)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      // central differences (one-sided at the edges), depth scaled up so the slopes tell
      const gx = 60 * (x === 0 ? soft[i + 1] - soft[i] : x === w - 1 ? soft[i] - soft[i - 1] : (soft[i + 1] - soft[i - 1]) / 2)
      const gy = 60 * (y === 0 ? soft[i + w] - soft[i] : y === h - 1 ? soft[i] - soft[i - w] : (soft[i + w] - soft[i - w]) / 2)
      // normal (−∂z/∂x, −∂z/∂y↑, 1); y runs down the image, so −∂z/∂y↑ = +gy
      shade[i] = clamp((-gx * lx + gy * ly + lz) / (Math.hypot(gx, gy, 1) * ln), 0, 1)
    }
  const BINS = 1024
  const hist = new Uint32Array(BINS)
  let count = 0
  for (let i = 0; i < N; i++)
    if (sub[i]) {
      hist[Math.min(BINS - 1, Math.floor(L[i] * BINS))]++
      count++
    }
  const cdf = new Float32Array(BINS)
  let run = 0
  for (let k = 0; k < BINS; k++) {
    cdf[k] = run / Math.max(1, count)
    run += hist[k]
  }
  const mean = blur(L, w, h, 10, 3)
  const dev = new Float32Array(N)
  for (let i = 0; i < N; i++) dev[i] = (L[i] - mean[i]) ** 2
  const vari = blur(dev, w, h, 10, 3)
  const inten = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const eq = cdf[Math.min(BINS - 1, Math.floor(L[i] * BINS))]
    const local = (L[i] - mean[i]) / (Math.sqrt(Math.max(vari[i], 1e-5)) + 0.04)
    inten[i] = clamp(0.35 * shade[i] + 0.45 / (1 + Math.exp(-1.6 * local)) + 0.2 * eq, 0, 1)
  }

  return { w, h, mask, depth, inten }
}

/** Bilinear sample of a scan map at (u, v), 0..1 from the top-left; outside the photo, the edge. */
export function sample(map: Float32Array, w: number, h: number, u: number, v: number) {
  const x = clamp(u, 0, 1) * (w - 1), y = clamp(v, 0, 1) * (h - 1)
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1)
  const fx = x - x0, fy = y - y0
  const a = map[y0 * w + x0] + (map[y0 * w + x1] - map[y0 * w + x0]) * fx
  const b = map[y1 * w + x0] + (map[y1 * w + x1] - map[y1 * w + x0]) * fx
  return a + (b - a) * fy
}
