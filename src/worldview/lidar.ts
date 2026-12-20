/**
 * Worldview's landing: the portrait as a LiDAR scan.
 *
 * The portrait is baked once (src/worldview/scan.ts, in a worker) into a subject mask, a depth
 * map and an intensity map. A screen-space grid samples them with the cover's framing (the eyes
 * where the cover puts them): every cell on the subject becomes a point; the wall only returns
 * along every third row, and not everywhere (sparse scan lines). Each point sits at its depth
 * (the wall well behind, the face forward, some jitter and the odd stray return), with x and y
 * scaled by (D − z)/D, so from the resting camera every point lands exactly on its cell: at rest
 * the cloud reads as a flat dot portrait, and the depth shows as soon as anything moves.
 *
 * One THREE.Points, one ShaderMaterial: round premultiplied dots, no depth buffer.
 *
 * Pointer: projected onto the portrait plane in the cloud's own space (a ray from the camera,
 * so the tilt and the scroll dolly are accounted for), smoothed frame-rate independently.
 * Points near it are pushed out along a radial falloff, swirl around it in the direction it
 * moves, scatter a little in depth, and drift along a curl field in proportion to how far they
 * are from home. A damped spring brings each one back to exactly its home position, where it
 * stops and leaves the simulation. The simulation runs at a fixed 120 Hz on the active points
 * only, over preallocated typed arrays (nothing allocated per frame), and uploads only the
 * range of the offset buffer it touched. When the pointer rests for IDLE_MS or leaves the
 * window, or a moment after a touch ends, the push fades out and the portrait rebuilds itself.
 *
 * Scroll: progress comes from the landing's own position each frame (no ScrollTrigger to keep
 * in step or clean up). The camera moves in, the depth spreads, the cloud drifts up more slowly
 * than the page and fades as the Worldview header comes up over it. Past the landing the canvas
 * hides and the loop stops; an IntersectionObserver restarts it.
 *
 * Colour: the dots are the theme's ink, mixed by the theme progress each frame (uInvert =
 * themeProgress()), so they turn with the page during a flip.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Matrix4, NormalBlending, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three'
import { EYES, eyeLine } from '../cover/glass'
import { reportBroken } from '../lib/media'
import { themeProgress } from '../lib/theme'
import { bakeScan, sample, SCAN_W, type Scan } from './scan'

export type LidarOptions = {
  /** The landing section: scroll progress is read from its position. */
  hero: HTMLElement
  /** The portrait's URL (resolved against the base path). */
  src: string
  /** Schedules the start (Worldview waits for the theme flip to land). Returns a cancel. */
  when: (start: () => void) => () => void
  /** While the first sweep runs: how far down the screen it has got, 0 … 1. */
  onReveal?: (front: number) => void
  /** The number of points, each time the cloud is laid out. */
  onCount?: (n: number) => void
  /** No WebGL, a failed load or a lost context: show the photograph instead. */
  onFail: () => void
}

const HALF_FOV = (15 * Math.PI) / 180 // a 30° lens
const STEP = 1 / 120 // simulation step, s
const IDLE_MS = 1500 // the push fades once the pointer has rested this long
const REVEAL_MS = 1900 // the first sweep, top to bottom
const SWEEP_MS = 2400 // later scan lines…
const PERIOD_MS = 9000 // …one every 9 s

// Forces, in px and s. PUSH × the radius is the push at the cursor; at rest the hole opens to
// about 0.65 of the radius, the displaced points banked up around its rim.
const SPRING = 55
const DAMP = 8
const PUSH = 290
const SWIRL = 0.55
const ZPUSH = 1.2
const CURL = 5

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const clamp01 = (x: number) => clamp(x, 0, 1)
const remap = (x: number, a: number, b: number) => clamp01((x - a) / (b - a))
const smooth = (x: number) => x * x * (3 - 2 * x)

/** mulberry32: the same layout for the same screen size, visit after visit. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── The bake, once per portrait for the life of the page ──────────────────────────────────

const scans = new Map<string, Promise<Scan>>()

function loadScan(src: string) {
  let job = scans.get(src)
  if (!job) {
    job = pixels(src).then(bake)
    job.catch(() => scans.delete(src))
    scans.set(src, job)
  }
  return job
}

async function pixels(src: string) {
  const img = new Image()
  img.decoding = 'async'
  img.src = src
  try {
    await img.decode()
  } catch (err) {
    reportBroken(img, 'LiDAR portrait')
    throw err
  }
  const w = SCAN_W
  const h = Math.max(1, Math.round((SCAN_W * img.naturalHeight) / img.naturalWidth))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('no 2D canvas')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  return { rgba: ctx.getImageData(0, 0, w, h).data, w, h }
}

function bake(job: { rgba: Uint8ClampedArray; w: number; h: number }) {
  return new Promise<Scan>((resolve) => {
    const here = () => resolve(bakeScan(job.rgba, job.w, job.h, EYES))
    let worker: Worker | null = null
    try {
      worker = new Worker(new URL('./scan.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      // no module workers: bake on this thread
    }
    if (!worker) return here()
    const w = worker
    w.onmessage = (e: MessageEvent<Scan>) => {
      w.terminate()
      resolve(e.data)
    }
    w.onerror = () => {
      w.terminate()
      here()
    }
    w.postMessage({ rgba: job.rgba, w: job.w, h: job.h, eyes: EYES })
  })
}

// ── The shaders ────────────────────────────────────────────────────────────────────────────

const VERT = /* glsl */ `
attribute vec3 aOffset;
attribute vec4 aData;   // intensity, depth, subject (0 | 1), seed
uniform float uPx;      // device px per CSS px
uniform float uDot;     // dot diameter at the portrait plane, CSS px
uniform float uFocal;   // camera distance at rest
uniform float uSpread;  // depth multiplier (scroll)
uniform float uAlpha;
uniform float uDolly;   // how far the camera has moved in (scroll), 0 … 1
uniform float uReveal;  // the first sweep, 0 … 1
uniform float uScan;    // a later scan line, screen y (−1 … 1), far off-screen when idle
varying float vA;
varying float vTint;
varying float vSize;

void main() {
  vec3 p = position;
  p.z *= uSpread;
  p += aOffset;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float y = gl_Position.y / gl_Position.w; // +1 at the top of the screen, −1 at the bottom
  float subject = aData.z;

  // The first sweep: a line runs down the screen and the returns light up behind it.
  float past = y - (1.15 - 2.3 * uReveal) + (aData.w - 0.5) * 0.03;
  float seen = smoothstep(0.0, 0.08, past);
  float edge = exp(-past * past * 2500.0);
  // Now and again a thin scan line passes.
  float q = (y - uScan) * 30.0;
  float band = exp(-q * q);

  float b = subject > 0.5 ? 0.18 + 0.82 * aData.x : 0.1 + 0.08 * aData.x;
  b *= 1.0 - 0.45 * uDolly * (1.0 - aData.y); // as the camera moves in, the far returns go first
  vA = clamp(b * seen * (1.0 + 0.5 * band) + 0.85 * edge, 0.0, 1.0) * uAlpha;
  vTint = clamp(edge + 0.8 * band, 0.0, 1.0);
  float size = uDot * (subject > 0.5 ? mix(0.85, 1.15, aData.x) : 0.8) * (1.0 + 0.6 * edge);
  vSize = max(1.5, size * uPx * uFocal / -mv.z);
  gl_PointSize = vSize + 1.0; // room for a one-pixel soft edge
}
`

// The theme's ink and accent (src/index.css: --light-fg/--dark-fg, --light-accent/--dark-accent).
const FRAG = /* glsl */ `
uniform float uInvert;  // the theme: 0 light … 1 dark
varying float vA;
varying float vTint;
varying float vSize;
const vec3 INK_LIGHT = vec3(14.0, 15.0, 18.0) / 255.0;
const vec3 INK_DARK = vec3(236.0, 235.0, 230.0) / 255.0;
const vec3 ACCENT_LIGHT = vec3(43.0, 59.0, 255.0) / 255.0;
const vec3 ACCENT_DARK = vec3(115.0, 129.0, 255.0) / 255.0;

void main() {
  // Coverage of a disc vSize device px across, antialiased over one pixel, so a dot keeps its
  // weight however small it is drawn.
  float d = length(gl_PointCoord - 0.5) * (vSize + 1.0);
  float a = vA * clamp(vSize * 0.5 - d + 0.5, 0.0, 1.0);
  if (a < 0.004) discard;
  vec3 ink = mix(INK_LIGHT, INK_DARK, uInvert);
  vec3 accent = mix(ACCENT_LIGHT, ACCENT_DARK, uInvert);
  gl_FragColor = vec4(mix(ink, accent, vTint) * a, a);
}
`

// ── The engine ─────────────────────────────────────────────────────────────────────────────

/** Starts the scan on `canvas` once the portrait is baked and `when` says go. Returns dispose. */
export function createLidar(canvas: HTMLCanvasElement, o: LidarOptions) {
  let disposed = false
  let stop: (() => void) | null = null
  let cancel = () => {}
  loadScan(o.src).then(
    (scan) => {
      if (disposed) return
      cancel = o.when(() => {
        if (disposed) return
        try {
          stop = run(canvas, scan, o)
        } catch (err) {
          console.warn('[lidar] could not start', err)
          o.onFail()
        }
      })
    },
    () => {
      if (!disposed) o.onFail()
    },
  )
  return () => {
    disposed = true
    cancel()
    stop?.()
    stop = null
  }
}

function run(canvas: HTMLCanvasElement, scan: Scan, o: LidarOptions) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  const hover = matchMedia('(hover: hover)').matches
  const coarse = matchMedia('(pointer: coarse)').matches

  const scene = new Scene()
  const camera = new PerspectiveCamera((HALF_FOV * 360) / Math.PI, 1, 1, 10)
  const uniforms = {
    uPx: { value: dpr },
    uDot: { value: 2 },
    uFocal: { value: 1 },
    uSpread: { value: 1 },
    uAlpha: { value: 1 },
    uDolly: { value: 0 },
    uReveal: { value: 0 },
    uScan: { value: -9 },
    uInvert: { value: themeProgress() },
  }
  const material = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: NormalBlending, premultipliedAlpha: true })
  const points = new Points(new BufferGeometry(), material)
  points.frustumCulled = false
  scene.add(points)

  // ── Layout: the grid, the points and the simulation's arrays (rebuilt on resize) ──
  let W = 0, H = 0, D = 1, sp = 1, cols = 0, rows = 0, R = 1, n = 0
  let home = new Float32Array(0), off = home, vel = home, zs = home
  let cell = new Int32Array(0), active = cell
  let on = new Uint8Array(0)
  let nActive = 0
  let offAttr = new BufferAttribute(off, 3)
  const range = { start: 0, count: 0 }

  function layout() {
    W = Math.max(1, canvas.clientWidth)
    H = Math.max(1, canvas.clientHeight)
    renderer.setSize(W, H, false)
    D = H / 2 / Math.tan(HALF_FOV) // at this distance one unit of the portrait plane is one CSS px
    camera.aspect = W / H
    camera.near = D * 0.05
    camera.far = D * 5
    camera.updateProjectionMatrix()

    // About 110 k cells on a desktop screen, 45 k on a phone; never closer than 3 px.
    const small = coarse || Math.min(W, H) < 700
    sp = Math.max(small ? 2.75 : 3, Math.sqrt((W * H) / (small ? 45_000 : 110_000)))
    cols = Math.ceil(W / sp) + 1
    rows = Math.ceil(H / sp) + 1
    R = clamp(0.16 * Math.min(W, H), 70, 170)

    // The cover's framing (src/cover/glass.ts coverUv): the eyes where the cover puts them.
    const s = Math.max(W / scan.w, H / scan.h), sw = scan.w * s, sh = scan.h * s
    const fx = clamp(W * 0.5 - EYES.x * sw, W - sw, 0)
    const fy = clamp(H * eyeLine(W > H) - EYES.y * sh, H - sh, 0)

    const max = cols * rows
    const P = new Float32Array(max * 3), A = new Float32Array(max * 4), Z = new Float32Array(max)
    cell = new Int32Array(max).fill(-1)
    const rand = rng(0x5ca1ab1e)
    const wall = -0.25 * H, relief = 0.16 * H
    let k = 0
    for (let cy = 0; cy < rows; cy++) {
      const py = cy * sp
      for (let cx = 0; cx < cols; cx++) {
        const px = (cx + (cy & 1) * 0.5) * sp // odd rows sit half a cell over
        const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand(), r5 = rand(), r6 = rand()
        const u = (px - fx) / sw, v = (py - fy) / sh
        const m = sample(scan.mask, scan.w, scan.h, u, v)
        const subject = m >= 0.5
        // The wall returns along every third row only, and not everywhere: sparse scan lines.
        if (!subject && (cy % 3 !== 0 || r1 > 0.55)) continue
        const d = subject ? sample(scan.depth, scan.w, scan.h, u, v) : 0
        // The outline's soft edge falls back toward the wall: the mixed returns of a real scan.
        let z = subject ? wall * (1 - smooth(clamp01((m - 0.5) * 2))) + d * relief : wall
        z += (r2 - 0.5) * 0.008 * H // depth jitter
        if (r3 < 0.012) z += (r4 - 0.5) * 0.14 * H // the odd stray return
        const kz = (D - z) / D // seen from the resting camera, the point lands on its cell
        P[k * 3] = (px - W / 2) * kz
        P[k * 3 + 1] = (H / 2 - py) * kz
        P[k * 3 + 2] = z
        A[k * 4] = subject ? sample(scan.inten, scan.w, scan.h, u, v) : r4
        A[k * 4 + 1] = d
        A[k * 4 + 2] = subject ? 1 : 0
        A[k * 4 + 3] = r5
        Z[k] = r6 * 2 - 1
        cell[cy * cols + cx] = k++
      }
    }
    n = k
    home = P.slice(0, n * 3)
    off = new Float32Array(n * 3)
    vel = new Float32Array(n * 3)
    zs = Z.slice(0, n)
    active = new Int32Array(n)
    on = new Uint8Array(n)
    nActive = 0
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(home, 3))
    offAttr = new BufferAttribute(off, 3).setUsage(DynamicDrawUsage)
    geo.setAttribute('aOffset', offAttr)
    geo.setAttribute('aData', new BufferAttribute(A.slice(0, n * 4), 4))
    points.geometry.dispose()
    points.geometry = geo
    uniforms.uDot.value = sp * 0.62
    uniforms.uFocal.value = D
    o.onCount?.(n)
  }

  // ── Pointer ──
  let rawX = 0, rawY = 0, has = false, inside = false, lastMove = -Infinity, pulse = 0
  let sx = 0, sy = 0, psx = 0, psy = 0, ux = 0, uy = 0, tiltX = 0, tiltY = 0, strength = 0
  const onMove = (e: PointerEvent) => {
    rawX = e.clientX
    rawY = e.clientY
    // A first move, a return to the window or a new touch starts where it is, not swept in.
    if (!has || !inside || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) {
      sx = psx = rawX
      sy = psy = rawY
      has = true
    }
    inside = true
    lastMove = performance.now()
  }
  const onEnd = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return
    inside = false
    pulse = performance.now() + 450 // a tap is a short pulse: the push outlasts the finger a little
  }
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) inside = false
  }
  const onBlur = () => {
    inside = false
  }

  // The cursor in the cloud's space: c0 on the plane z = 0; at depth z it is c0 + k·z.
  let c0x = 0, c0y = 0, kx = 0, ky = 0
  const ray = new Vector3(), org = new Vector3(), inv = new Matrix4()
  function cursor() {
    ray.set((sx / W) * 2 - 1, 1 - (sy / H) * 2, 0.5).unproject(camera)
    org.copy(camera.position)
    ray.sub(org)
    inv.copy(points.matrixWorld).invert()
    org.applyMatrix4(inv)
    ray.transformDirection(inv)
    const t = -org.z / ray.z
    c0x = org.x + ray.x * t
    c0y = org.y + ray.y * t
    kx = ray.x / ray.z
    ky = ray.y / ray.z
  }

  /** Wakes the resting points within reach of the cursor (looked up by grid cell). */
  function gather(spread: number) {
    const gx = c0x + W / 2, gy = H / 2 - c0y // the cursor on the resting screen
    const reach = (R * 1.4) / sp
    const R2 = R * R
    const y0 = Math.max(0, Math.floor(gy / sp - reach)), y1 = Math.min(rows - 1, Math.ceil(gy / sp + reach))
    for (let cy = y0; cy <= y1; cy++) {
      const c = gx / sp - (cy & 1) * 0.5
      const x0 = Math.max(0, Math.floor(c - reach)), x1 = Math.min(cols - 1, Math.ceil(c + reach))
      const row = cy * cols
      for (let cx = x0; cx <= x1; cx++) {
        const i = cell[row + cx]
        if (i < 0 || on[i]) continue
        const j = i * 3, z = home[j + 2] * spread
        const dx = home[j] - c0x - kx * z, dy = home[j + 1] - c0y - ky * z
        if (dx * dx + dy * dy < R2) {
          on[i] = 1
          active[nActive++] = i
        }
      }
    }
  }

  let lo = 0, hi = -1 // the range of points written this frame
  /** One fixed step for the active points; those home again drop out, exactly at rest. */
  function step(dt: number, spread: number, T: number) {
    const R2 = R * R, push = PUSH * R * strength
    const speed = Math.hypot(ux, uy), swirl = SWIRL * (speed / (speed + 500))
    let w = 0
    for (let a = 0; a < nActive; a++) {
      const i = active[a], j = i * 3
      if (i < lo) lo = i
      if (i > hi) hi = i
      const hx = home[j], hy = home[j + 1]
      let ox = off[j], oy = off[j + 1], oz = off[j + 2]
      let vx = vel[j], vy = vel[j + 1], vz = vel[j + 2]
      let fx = -SPRING * ox - DAMP * vx
      let fy = -SPRING * oy - DAMP * vy
      let fz = -SPRING * oz - DAMP * vz
      const z = home[j + 2] * spread + oz
      const dx = hx + ox - c0x - kx * z, dy = hy + oy - c0y - ky * z
      const r2 = dx * dx + dy * dy
      if (push > 0 && r2 < R2) {
        const r = Math.sqrt(r2) + 1e-3, q = 1 - r / R, f = push * q * q
        const nx = dx / r, ny = dy / r
        // Around the cursor, the way it is going: the flow past a moving finger.
        const t = f * swirl * (ux * ny - uy * nx > 0 ? 1 : -1)
        fx += f * nx - ny * t
        fy += f * ny + nx * t
        fz += f * ZPUSH * zs[i]
      }
      // Curl drift, in proportion to the distance from home (none at all at home).
      const o2 = ox * ox + oy * oy + oz * oz
      if (o2 > 0.25) {
        const g = (Math.sqrt(o2) * CURL) / 0.012
        const X = hx * 0.011 + T, Y = hy * 0.013 - 0.7 * T
        const cq = 0.0035 * Math.cos((hx + hy) * 0.007 + 1.3 * T)
        fx += g * (-0.013 * Math.sin(X) * Math.sin(Y) + cq)
        fy -= g * (0.011 * Math.cos(X) * Math.cos(Y) + cq)
      }
      vx += fx * dt
      vy += fy * dt
      vz += fz * dt
      ox += vx * dt
      oy += vy * dt
      oz += vz * dt
      if ((push === 0 || r2 >= R2) && ox * ox + oy * oy + oz * oz < 0.01 && vx * vx + vy * vy + vz * vz < 1) {
        off[j] = off[j + 1] = off[j + 2] = 0
        vel[j] = vel[j + 1] = vel[j + 2] = 0
        on[i] = 0
        continue
      }
      off[j] = ox
      off[j + 1] = oy
      off[j + 2] = oz
      vel[j] = vx
      vel[j + 1] = vy
      vel[j + 2] = vz
      active[w++] = i
    }
    nActive = w
  }

  // ── The frame loop ──
  let raf = 0, last = 0, acc = 0, inView = false, hidden = false, dead = false
  let start = 0, revealed = false, dirty = false, dirtyAt = 0
  const born = performance.now()

  const frame = (now: number) => {
    if (!inView || dead) {
      raf = 0
      return
    }
    raf = requestAnimationFrame(frame)
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60
    last = now
    if (dirty && now - dirtyAt > 120) {
      dirty = false
      if (canvas.clientWidth !== W || canvas.clientHeight !== H) layout()
    }

    // Scroll: 0 with the landing in full view, 1 once it has gone past the top. Read as it is
    // (Lenis already smooths the scroll), so the cloud never lags the page or lingers after a jump.
    const box = o.hero.getBoundingClientRect()
    const p = clamp01(-box.top / Math.max(1, box.height))
    show(p < 0.995)
    if (hidden) return
    if (!start) start = now // the sweep starts on the first frame on screen

    // Pointer, smoothed against the frame rate.
    const k = 1 - Math.exp(-dt * 18)
    sx += (rawX - sx) * k
    sy += (rawY - sy) * k
    const kv = 1 - Math.exp(-dt * 10)
    ux += ((sx - psx) / dt - ux) * kv
    uy += ((psy - sy) / dt - uy) * kv // the cloud's y points up
    psx = sx
    psy = sy
    const want = (!inside && now > pulse) || now - lastMove > IDLE_MS ? 0 : 1 - smooth(remap(p, 0.04, 0.4))
    strength += (want - strength) * (1 - Math.exp(-dt * (want > strength ? 9 : 2.4)))
    if (want === 0 && strength < 0.002) strength = 0

    // The view: a slight turn toward the pointer (on touch screens, a slow sway instead), the
    // camera moving in with the scroll while the cloud drifts up and its depth spreads.
    const kt = 1 - Math.exp(-dt * 2.6)
    tiltX += ((hover && has ? (sx / W) * 2 - 1 : 0) - tiltX) * kt
    tiltY += ((hover && has ? (sy / H) * 2 - 1 : 0) - tiltY) * kt
    const T = (now - born) / 1000
    const swayY = hover ? 0 : 0.05 * Math.sin(T * 0.33), swayX = hover ? 0 : 0.025 * Math.sin(T * 0.27 + 1.3)
    const e = smooth(p)
    const spread = 1 + 1.4 * e
    camera.position.set(0, 0, D * (1 - 0.32 * e))
    camera.updateMatrixWorld()
    points.position.y = 0.16 * H * p
    points.rotation.set(0.06 * tiltY + swayX, 0.11 * tiltX + swayY, 0)
    points.updateMatrixWorld()

    // The points near the cursor, and those still on their way home.
    if (strength > 0 || nActive > 0) {
      cursor()
      if (strength > 0) gather(spread)
      lo = n
      hi = -1
      acc += dt
      let steps = 0
      while (acc >= STEP && steps < 8) {
        step(STEP, spread, T * 0.35)
        acc -= STEP
        steps++
      }
      if (steps === 8) acc = 0
      if (hi >= lo) {
        range.start = lo * 3
        range.count = (hi - lo + 1) * 3
        offAttr.updateRanges.length = 0
        offAttr.updateRanges.push(range)
        offAttr.needsUpdate = true
      }
    } else acc = 0

    // The first sweep (the photograph underneath is wiped away along with it), then a scan
    // line every PERIOD_MS.
    const since = now - start
    const rv = clamp01(since / REVEAL_MS)
    if (!revealed) {
      o.onReveal?.(clamp01(1.15 * rv - 0.075))
      revealed = rv >= 1
    }
    const ph = since - REVEAL_MS - 4000
    uniforms.uScan.value = ph > 0 && ph % PERIOD_MS < SWEEP_MS ? 1.15 - (2.3 * (ph % PERIOD_MS)) / SWEEP_MS : -9
    uniforms.uReveal.value = rv
    uniforms.uSpread.value = spread
    uniforms.uDolly.value = e
    uniforms.uAlpha.value = 1 - smooth(remap(p, 0.1, 0.7)) // gone by the time the title is mid-screen
    uniforms.uInvert.value = themeProgress()
    renderer.render(scene, camera)
  }

  function show(on: boolean) {
    if (on === !hidden) return
    hidden = !on
    canvas.style.visibility = on ? '' : 'hidden'
  }

  const ro = new ResizeObserver(() => {
    dirty = true
    dirtyAt = performance.now()
  })
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting
    if (!inView) show(false) // the last frame drawn must not stay up once the landing has gone
    if (inView && !raf && !dead) {
      last = 0
      raf = requestAnimationFrame(frame)
    }
  })
  const lost = (e: Event) => {
    e.preventDefault()
    dispose()
    o.onFail()
  }

  function dispose() {
    if (dead) return
    dead = true
    cancelAnimationFrame(raf)
    raf = 0
    io.disconnect()
    ro.disconnect()
    removeEventListener('pointermove', onMove)
    removeEventListener('pointerdown', onMove)
    removeEventListener('pointerup', onEnd)
    removeEventListener('pointercancel', onEnd)
    document.removeEventListener('pointerout', onOut)
    removeEventListener('blur', onBlur)
    canvas.removeEventListener('webglcontextlost', lost)
    points.geometry.dispose()
    material.dispose()
    renderer.dispose()
    renderer.forceContextLoss() // drop the context now, not whenever the canvas is collected
    canvas.style.visibility = ''
  }

  layout()
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerdown', onMove, { passive: true })
  addEventListener('pointerup', onEnd, { passive: true })
  addEventListener('pointercancel', onEnd, { passive: true })
  document.addEventListener('pointerout', onOut, { passive: true })
  addEventListener('blur', onBlur)
  canvas.addEventListener('webglcontextlost', lost)
  ro.observe(canvas)
  io.observe(o.hero)
  return dispose
}
