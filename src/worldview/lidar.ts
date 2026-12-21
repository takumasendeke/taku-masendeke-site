/**
 * Worldview's landing: the owner's portrait as a point cloud, lit by the pointer.
 *
 * Relief: scripts/bake-face.py turned the photograph (scripts/face/portrait-angle.jpg) into two
 * maps (public/media/worldview/): face-geometry.png (height and surface normal) and
 * face-surface.png (albedo, gloss, ambient occlusion), with the anchors in face.json. A hexagonal
 * grid in screen space, laid over the portrait by frame.ts, samples them: every cell on the
 * subject becomes a point at its height, with x and y scaled by (D − z)/D, so from the resting
 * camera the points land exactly on the grid; the depth shows as the view turns toward the
 * pointer.
 *
 * Light: a point light hangs a fixed distance in front of whatever part of the portrait is under
 * the pointer (a coarse, blurred depth grid). Every point is shaded in the vertex shader: a low
 * cool fill at rest (the relief still legible), then diffuse light and a specular that tightens on
 * the glossy parts (the lenses, the skin) near the light, which dims the fill a little, so the
 * face reads lit from wherever the pointer is. Brightness sets each dot's size (always with gaps
 * between them) and, in the highlights, a soft halo. Without a pointer (before the first move,
 * between touches) the light drifts around the face on its own. No cursor disc, nothing to page
 * through: one portrait.
 *
 * Scatter: a moving pointer parts the dots a little. Points within reach of it (found along the
 * pointer's ray through the cloud, so the turn and the scroll are accounted for) are pushed out
 * along a radial falloff, swirl a little the way it is going and scatter slightly in depth; a
 * damped spring brings each one back to exactly its home position, where it leaves the
 * simulation. The push follows the pointer's speed, so a resting pointer leaves the lit spot
 * whole. A fixed 120 Hz step over the active points only, on preallocated typed arrays, uploading
 * only the range of the offsets it touched.
 *
 * The cloud simply fades in once the theme flip has landed (no photograph turns into it), then a
 * scan line passes down the face every PERIOD_MS.
 *
 * Around it: columns of glyphs falling far behind the head (dimmed where the head is), and a
 * contour terrain across the bottom of the screen whose lines run hot in drifting patches and
 * near the light. All of it is light added onto the dark page: one THREE.Points for the face, one
 * for the glyphs, one quad for the terrain, no depth buffer.
 *
 * Scroll: progress comes from the landing's own position each frame (no ScrollTrigger to keep in
 * step or clean up). The camera moves in, the cloud drifts up more slowly than the page and fades
 * as the Worldview header comes up over it. Past the landing the canvas hides and the loop stops;
 * an IntersectionObserver restarts it.
 *
 * Theme: the whole scene's alpha follows the theme progress (uAlpha × themeProgress()), so it is
 * gone with the dark side when the flip back to light runs.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, Group, Matrix4, Mesh, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three'
import { reportBroken } from '../lib/media'
import { themeProgress } from '../lib/theme'
import { FACE, frame } from './frame'

export type LidarOptions = {
  /** The landing section: scroll progress is read from its position. */
  hero: HTMLElement
  /** The baked maps (scripts/bake-face.py), resolved against the base path. */
  maps: { geometry: string; surface: string }
  /** Schedules the start (Worldview waits for the theme flip to land). Returns a cancel. */
  when: (start: () => void) => () => void
  /** The number of points on the portrait, each time the cloud is laid out. */
  onCount?: (n: number) => void
  /** No WebGL, a failed load or a lost context: show the still instead. */
  onFail: () => void
}

const HALF_FOV = (15 * Math.PI) / 180 // a 30° lens
const ROWS = 128 // grid rows from crown to chin
const FADE_MS = 900 // the cloud fading in
const SWEEP_MS = 2400 // a scan line down the face…
const PERIOD_MS = 9000 // …one every 9 s
const HOLD_MS = 2000 // on a touch screen the light stays where the finger left it this long

// The scatter, in CSS px and s. A spring of about 1.2 Hz, a little under critical damping (the
// dots overshoot home by a hair), stiffening as a dot strays (LEASH grid spacings doubles it), so
// none goes far. PUSH × SPRING × the reach is the strongest push, at full speed (FULL px/s and
// over), a third of the reach out from the pointer; none right under it and none at the reach, so
// the dots thin out softly around it rather than leave a hole. Each dot takes it a little more or
// less (VARY) and a little askew (JITTER, radians), so the rows never comb into lines. In an
// offline run of a 1000 px/s swipe half the dots it reached moved under 0.6 spacings, nine in ten
// under 1.2, none past 2.1.
const SPRING = 60
const DAMP = 9
const STEP = 1 / 120
const PUSH = 0.25
const FULL = 1100
const SWIRL = 0.3
const ZPUSH = 0.9
const LEASH = 1.5
const VARY = 0.45
const JITTER = 0.6
const CELL = 13 // the glyph rain's row height, CSS px
const GLYPHS = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZλΩΦπΣμΔθ+−×=<>/:*#%']
const ATLAS = 8 // glyphs per row of the atlas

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

// ── The maps, decoded once for the life of the page ───────────────────────────────────────

type Maps = { geo: Uint8ClampedArray; srf: Uint8ClampedArray; w: number; h: number }
const loaded = new Map<string, Promise<Maps>>()

function loadMaps({ geometry, surface }: LidarOptions['maps']) {
  const key = `${geometry}|${surface}`
  let job = loaded.get(key)
  if (!job) {
    job = Promise.all([pixels(geometry), pixels(surface)]).then(([g, s]) => {
      if (g.w !== s.w || g.h !== s.h) throw new Error('the relief maps differ in size')
      return { geo: g.data, srf: s.data, w: g.w, h: g.h }
    })
    job.catch(() => loaded.delete(key))
    loaded.set(key, job)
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
    reportBroken(img, 'Worldview relief map')
    throw err
  }
  const w = img.naturalWidth, h = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx || !w || !h) throw new Error('the relief map could not be read')
  ctx.drawImage(img, 0, 0)
  return { data: ctx.getImageData(0, 0, w, h).data, w, h }
}

/** The maps at photograph position (u, v), 0 … 1, blended over the texels on the subject only
 *  (so the silhouette keeps its line). Writes the six channels into `out`; returns the share of
 *  the blend that fell on the subject, 0 when it is mostly off it. */
function sample(m: Maps, u: number, v: number, out: Float32Array) {
  const fx = u * m.w - 0.5, fy = v * m.h - 0.5
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0
  out.fill(0)
  let sum = 0
  for (let j = 0; j < 2; j++) {
    const y = y0 + j
    if (y < 0 || y >= m.h) continue
    for (let i = 0; i < 2; i++) {
      const x = x0 + i
      if (x < 0 || x >= m.w) continue
      const k = (y * m.w + x) * 4
      if (m.geo[k] === 0) continue // off the subject
      const w = (j ? ty : 1 - ty) * (i ? tx : 1 - tx)
      sum += w
      out[0] += w * m.geo[k]
      out[1] += w * m.geo[k + 1]
      out[2] += w * m.geo[k + 2]
      out[3] += w * m.srf[k]
      out[4] += w * m.srf[k + 1]
      out[5] += w * m.srf[k + 2]
    }
  }
  if (sum < 0.5) return 0
  for (let q = 0; q < 6; q++) out[q] /= sum
  return sum
}

/** The glyphs for the rain, white on clear, ATLAS × ATLAS cells, in the site's system face. */
function glyphAtlas() {
  const C = 64
  const c = document.createElement('canvas')
  c.width = c.height = ATLAS * C
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('no 2D canvas')
  ctx.fillStyle = '#fff'
  ctx.font = `500 ${Math.round(C * 0.7)}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-mono').trim() || 'system-ui, sans-serif'}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  GLYPHS.forEach((g, i) => ctx.fillText(g, ((i % ATLAS) + 0.5) * C, (Math.floor(i / ATLAS) + 0.54) * C))
  return new CanvasTexture(c)
}

// ── The shaders ────────────────────────────────────────────────────────────────────────────

const FACE_VERT = /* glsl */ `
attribute vec3 aNormal;
attribute vec4 aSurf;   // albedo, gloss, occlusion, seed
attribute float aFade;  // 1 on the subject, down to 0 where the photograph ends
attribute vec3 aOffset; // the scatter: how far the point has been knocked from home, CSS px
uniform float uPx;      // device px per CSS px
uniform float uSp;      // grid spacing, CSS px
uniform float uFocal;   // the camera's distance at rest
uniform float uTime;    // s
uniform float uScan;    // a scan line, screen y (−1 … 1), far off-screen when idle
uniform vec3 uLight;    // the light, world space
uniform vec2 uPower;    // its strength: a tight hot spot, a broad wash
uniform vec2 uReach;    // their falloff distances
varying vec3 vColor;
varying float vCore;    // the dot's diameter, device px
varying float vGlow;    // its halo, 0 … 1
varying float vSize;    // the sprite, device px

const vec3 KEY = vec3(-0.5, 0.45, 0.74); // a dim fill from the upper left

void main() {
  vec4 world = modelMatrix * vec4(position + aOffset, 1.0);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  vec3 n = normalize(mat3(modelMatrix) * aNormal);
  float alb = aSurf.x, gloss = aSurf.y, occ = aSurf.z, seed = aSurf.w;

  // At rest: a low, cool fill, enough for the relief to read, and a little rim on the turns.
  float fill = (0.07 + 0.3 * alb) * (0.45 + 0.55 * occ) + max(dot(n, KEY), 0.0) * 0.17 * (0.35 + 0.65 * alb);
  fill += pow(1.0 - clamp(n.z, 0.0, 1.0), 3.0) * 0.25 * (0.3 + 0.7 * alb);

  // The light: diffuse, and a specular that tightens on the glossy parts (the lenses, the skin).
  vec3 L = uLight - world.xyz;
  float dist = length(L);
  L /= dist;
  vec2 q2 = 1.0 + (dist / uReach) * (dist / uReach);
  vec2 fall = uPower / (q2 * sqrt(q2));
  float att = fall.x + fall.y;
  float facing = dot(n, L);
  vec3 h = normalize(L + normalize(cameraPosition - world.xyz));
  float spec = facing > 0.0 ? pow(max(dot(n, h), 0.0), 16.0 + 48.0 * gloss) * (0.2 + 1.3 * gloss) : 0.0;
  float b = fill * (1.0 - 0.4 * min(att, 1.0)) + att * (1.7 * max(facing, 0.0) * (0.2 + 0.8 * alb) + spec);
  b *= 0.93 + 0.07 * sin(uTime * (1.1 + 2.3 * seed) + seed * 40.0); // a faint shimmer

  // A scan line now and then; a point knocked out of place catches a little more light.
  float sc = (gl_Position.y / gl_Position.w - uScan) * 30.0;
  b *= (1.0 + 0.5 * exp(-sc * sc)) * (1.0 + 0.25 * min(length(aOffset) / uSp, 1.5));
  b = clamp(b * aFade, 0.0, 1.6);

  // Brightness sets the dot: the brighter the bigger, with gaps always; a halo in the highlights.
  // Device px per CSS px of the resting grid, from home: a point knocked toward the camera grows.
  float scale = uPx * (uFocal - position.z) / -mv.z;
  vCore = max(1.0, uSp * min(0.74, 0.12 + 0.62 * pow(b, 0.75)) * scale);
  vGlow = smoothstep(0.85, 1.5, b);
  vSize = vCore * (1.0 + 2.6 * vGlow) + 1.0;
  gl_PointSize = vSize;
  vColor = mix(vec3(0.55, 0.65, 0.8), vec3(1.0), smoothstep(0.4, 1.2, b)) * min(b, 1.0);
}
`

const FACE_FRAG = /* glsl */ `
uniform float uAlpha;
varying vec3 vColor;
varying float vCore;
varying float vGlow;
varying float vSize;

void main() {
  float d = length(gl_PointCoord - 0.5) * vSize; // device px from the centre
  float r = vCore * 0.5;
  float core = clamp(r - d + 0.5, 0.0, 1.0);     // a disc, antialiased over one pixel
  float halo = vGlow * 0.18 * exp(-max(d - r, 0.0) / max(r * 0.9, 0.5));
  // Light added to the page: the alpha follows the light, so a dim dot never darkens the ground.
  float a = max(core, halo) * uAlpha * max(vColor.r, max(vColor.g, vColor.b));
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * max(core, halo) * uAlpha, a);
}
`

const RAIN_VERT = /* glsl */ `
attribute vec4 aCol;    // the column: speed (rows/s), phase, strength, tail (rows)
attribute vec3 aCell;   // row, seed, behind the head (0 … 1)
uniform float uPx;
uniform float uFocal;
uniform float uTime;
uniform float uRows;
uniform float uGlyph;   // the glyph's size, CSS px
uniform float uCount;   // glyphs in the atlas
uniform vec3 uGlow;     // the light on the screen (NDC) and the screen's aspect
varying float vA;
varying float vHead;
varying float vTail;
varying float vGlyph;

float hash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float row = aCell.x, seed = aCell.y;
  // A drop runs down the column with a fading tail, then a pause before the next.
  float span = (uRows + aCol.w) * 1.5;
  float k = mod(uTime * aCol.x + aCol.y * span, span) - row;
  float tail = k >= 0.0 && k < aCol.w ? pow(1.0 - k / aCol.w, 1.5) : 0.0;
  float lead = k >= 0.0 && k < 1.0 ? 1.0 : 0.0;
  // Between drops a few glyphs stay faintly lit, changing now and then.
  float idle = hash(seed * 31.0 + floor(uTime * 0.7 + seed * 5.0)) > 0.72 ? 0.09 : 0.0;
  vec2 dl = (gl_Position.xy / gl_Position.w - uGlow.xy) * vec2(uGlow.z, 1.0);
  float near = exp(-dot(dl, dl) * 6.0);
  vA = (idle + 0.85 * tail + 0.7 * lead) * aCol.z * (1.0 - 0.9 * aCell.z) * (1.0 + 1.3 * near);
  vHead = lead;
  vTail = tail;
  vGlyph = floor(hash(seed * 7.0 + floor(uTime * (1.5 + 12.0 * tail) + seed * 13.0)) * uCount);
  gl_PointSize = vA > 0.003 ? uGlyph * uPx * (uFocal - position.z) / -mv.z : 1.0;
}
`

const RAIN_FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uAlpha;
varying float vA;
varying float vHead;
varying float vTail;
varying float vGlyph;
const float N = ${ATLAS.toFixed(1)};

void main() {
  if (vA < 0.003) discard;
  vec2 cell = vec2(mod(vGlyph, N), floor(vGlyph / N));
  vec2 uv = vec2((cell.x + gl_PointCoord.x) / N, 1.0 - (cell.y + gl_PointCoord.y) / N);
  // The glyph, and down a falling drop a faint streak of light through it.
  float x = gl_PointCoord.x - 0.5;
  float a = (texture2D(uAtlas, uv).a + 0.35 * vTail * exp(-x * x * 260.0)) * vA * uAlpha;
  if (a < 0.003) discard;
  a = min(a, 1.0);
  vec3 c = mix(vec3(0.5, 0.64, 0.78), vec3(0.9, 0.96, 1.0), vHead);
  gl_FragColor = vec4(c * a, a * c.b);
}
`

const LAND_VERT = /* glsl */ `
uniform float uTop; // the terrain's top edge, clip space
void main() {
  gl_Position = vec4(position.x * 2.0 - 1.0, mix(-1.0, uTop, position.y), 0.0, 1.0);
}
`

const LAND_FRAG = /* glsl */ `
uniform vec2 uRes;      // the screen, CSS px
uniform float uPx;      // device px per CSS px
uniform float uHorizon; // the terrain's top edge, CSS px from the top
uniform float uTime;
uniform float uAlpha;
uniform vec3 uGlow;     // the light on the screen (CSS px) and its strength
uniform vec2 uDrift;    // parallax with the view's turn

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y * uPx - gl_FragCoord.y) / uPx; // CSS px, y down
  float t = (px.y - uHorizon) / max(uRes.y - uHorizon, 1.0);         // 0 at the edge, 1 at the bottom
  if (t <= 0.0) discard;
  // A ground seen at a low angle: far and compressed at the top, near at the bottom.
  float z = 1.0 / (0.16 + t);
  vec2 g = vec2((px.x - 0.5 * uRes.x) / uRes.y * z * 1.7, z * 1.3) + uDrift;
  float lv = fbm(g * 0.9 + vec2(0.0, uTime * 0.02)) * 10.0;
  // Contour lines one device pixel across wherever they are, with a glow around them.
  float fw = fwidth(lv);
  float e = abs(fract(lv + 0.5) - 0.5) / max(fw, 1e-4);
  float line = 1.0 - smoothstep(0.35, 1.25, e);
  float halo = exp(-e * 0.45);
  float resolve = 1.0 - smoothstep(0.12, 0.35, fw); // lines packed too close (far off) let go
  // They run hot in drifting patches, and near the light.
  float charge = smoothstep(0.45, 0.7, fbm(g * 0.55 + vec2(uTime * 0.05, -uTime * 0.03) + 11.0));
  vec2 dl = (px - uGlow.xy) / uRes.y;
  float hot = clamp(charge + uGlow.z * exp(-dot(dl, dl) * 5.0), 0.0, 1.0);
  float fade = smoothstep(0.0, 0.4, t) * (1.0 - 0.35 * smoothstep(0.85, 1.0, t));
  float a = min(1.0, fade * (resolve * (line * (0.06 + 1.0 * hot) + halo * 0.4 * hot) + 0.05 * hot * exp(-e * 0.06)) * uAlpha);
  if (a < 0.003) discard;
  vec3 c = mix(vec3(0.5, 0.66, 0.76), vec3(0.93, 0.97, 1.0), hot);
  gl_FragColor = vec4(c * a, a * c.b);
}
`

// ── The engine ─────────────────────────────────────────────────────────────────────────────

/** Starts the portrait on `canvas` once the maps are in and `when` says go. Returns dispose. */
export function createLidar(canvas: HTMLCanvasElement, o: LidarOptions) {
  let disposed = false
  let stop: (() => void) | null = null
  let cancel = () => {}
  loadMaps(o.maps).then(
    (maps) => {
      if (disposed) return
      cancel = o.when(() => {
        if (disposed) return
        try {
          stop = run(canvas, maps, o)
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

function run(canvas: HTMLCanvasElement, maps: Maps, o: LidarOptions) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)
  const hover = matchMedia('(hover: hover)').matches

  const scene = new Scene()
  const camera = new PerspectiveCamera((HALF_FOV * 360) / Math.PI, 1, 1, 10)
  const view = new Group() // turns toward the pointer: the face, and the rain far behind it
  scene.add(view)
  const light = new Vector3()
  const shared = { uPx: { value: dpr }, uFocal: { value: 1 }, uTime: { value: 0 } }
  const additive = { transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true } as const

  const faceU = {
    ...shared,
    uSp: { value: 4 },
    uScan: { value: -9 },
    uLight: { value: light },
    uPower: { value: new Vector2(1, 0.5) },
    uReach: { value: new Vector2(150, 450) },
    uAlpha: { value: 1 },
  }
  const faceMat = new ShaderMaterial({ uniforms: faceU, vertexShader: FACE_VERT, fragmentShader: FACE_FRAG, ...additive })
  const face = new Points(new BufferGeometry(), faceMat)
  face.frustumCulled = false

  const atlas = glyphAtlas()
  const rainU = { ...shared, uRows: { value: 1 }, uGlyph: { value: 10 }, uCount: { value: GLYPHS.length }, uAtlas: { value: atlas }, uAlpha: { value: 0 }, uGlow: { value: new Vector3() } }
  const rainMat = new ShaderMaterial({ uniforms: rainU, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, ...additive })
  const rain = new Points(new BufferGeometry(), rainMat)
  rain.frustumCulled = false
  view.add(rain, face)

  const landU = {
    uPx: shared.uPx,
    uTime: shared.uTime,
    uRes: { value: new Vector2(1, 1) },
    uTop: { value: 0 },
    uHorizon: { value: 0 },
    uAlpha: { value: 0 },
    uGlow: { value: new Vector3() },
    uDrift: { value: new Vector2() },
  }
  const landGeo = new BufferGeometry()
  landGeo.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3))
  landGeo.setIndex([0, 1, 2, 2, 1, 3])
  const landMat = new ShaderMaterial({ uniforms: landU, vertexShader: LAND_VERT, fragmentShader: LAND_FRAG, ...additive })
  const land = new Mesh(landGeo, landMat)
  land.frustumCulled = false
  scene.add(land)

  // ── Layout: the portrait's points, the rain, the terrain (rebuilt on resize) ──
  let W = 0, H = 0, D = 1, horizon = 0, lift = 1
  const orbit = { x: 0, y: 0, rx: 1, ry: 1, cy: 0, ex: 1, ey: 1 }
  // The scatter's state: home positions, offsets and velocities (x, y, z per point), a depth
  // sign and a skew (its cosine and sine) per point, and the list of points in motion.
  let n = 0, R = 1, leash = 1
  let home = new Float32Array(0), off = new Float32Array(0), vel = new Float32Array(0), zs = new Float32Array(0)
  let jc = new Float32Array(0), js = new Float32Array(0)
  let active = new Int32Array(0), on = new Uint8Array(0), nActive = 0
  let offAttr = new BufferAttribute(off, 3)
  // The portrait's depth on a coarse screen grid (blurred, the mean depth off the face): the
  // light hangs a fixed distance in front of whatever is under the pointer.
  const OC = 12
  let ow = 1, oh = 1, depth = new Float32Array(1)
  const S = new Float32Array(6)

  function layout() {
    W = Math.max(1, canvas.clientWidth)
    H = Math.max(1, canvas.clientHeight)
    renderer.setSize(W, H, false)
    D = H / 2 / Math.tan(HALF_FOV) // at this distance one unit of the z = 0 plane is one CSS px
    camera.aspect = W / H
    camera.near = D * 0.05
    camera.far = D * 5
    camera.updateProjectionMatrix()
    shared.uFocal.value = D

    const f = frame(W, H)
    const [pw, ph] = FACE.size
    const [hx0, hy0, hx1, hy1] = FACE.head
    const [d0, d1] = FACE.depth
    const fw = pw * f.s, fh = ph * f.s // the photograph on the screen
    const headH = (hy1 - hy0) * fh
    const sp = clamp(headH / ROWS, 3.4, 7)
    const rowH = sp * 0.866
    const ref = (d0 + d1) / 2 // this height sits on the z = 0 plane

    // The portrait: one point per grid cell on the subject.
    const bx0 = Math.max(0, f.x), bx1 = Math.min(W, f.x + fw)
    const by0 = Math.max(0, f.y), by1 = Math.min(H, f.y + fh)
    const max = (Math.ceil((by1 - by0) / rowH) + 2) * (Math.ceil((bx1 - bx0) / sp) + 3)
    const P = new Float32Array(max * 3), N = new Float32Array(max * 3), A = new Float32Array(max * 4), F = new Float32Array(max)
    ow = Math.ceil(W / OC) + 1
    oh = Math.ceil(H / OC) + 1
    let occ = new Uint8Array(ow * oh) // where the portrait is, coarsely: the rain dims behind it
    const zsum = new Float32Array(ow * oh), zn = new Uint16Array(ow * oh)
    let ztot = 0
    const rand = rng(0x5ca1ab1e)
    const Z = new Float32Array(max), J = new Float32Array(max)
    n = 0
    for (let r = Math.max(0, Math.floor(by0 / rowH)); r * rowH <= by1 && n < max; r++) {
      const py = r * rowH, v = (py - f.y) / fh
      if (v < 0 || v >= 1) continue
      for (let c = Math.max(0, Math.floor(bx0 / sp) - 1); n < max; c++) {
        const px = (c + (r & 1) * 0.5) * sp
        if (px > bx1) break
        const u = (px - f.x) / fw
        if (u < 0 || u >= 1) continue
        const cov = sample(maps, u, v, S)
        if (!cov) continue
        const z = (d0 + ((S[0] - 1) / 254) * (d1 - d0) - ref) * f.s
        const kz = (D - z) / D // seen from the resting camera, the point lands on its cell
        P[n * 3] = (px - W / 2) * kz
        P[n * 3 + 1] = (H / 2 - py) * kz
        P[n * 3 + 2] = z
        const nx = S[1] / 127.5 - 1, ny = S[2] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
        const nl = Math.hypot(nx, ny, nz) || 1
        N[n * 3] = nx / nl
        N[n * 3 + 1] = ny / nl
        N[n * 3 + 2] = nz / nl
        A[n * 4] = S[3] / 255
        A[n * 4 + 1] = S[4] / 255
        A[n * 4 + 2] = S[5] / 255
        A[n * 4 + 3] = rand()
        Z[n] = rand() * 2 - 1 // which way, and how far, the scatter throws it in depth
        J[n] = (rand() * 2 - 1) * JITTER // how far askew of straight out
        // The photograph ends below the collar: the body fades out before it does.
        F[n] = (1 - smooth(remap(v, 0.84, 0.99))) * (0.6 + 0.4 * remap(cov, 0.5, 1))
        const ci = Math.floor(py / OC) * ow + Math.floor(px / OC)
        occ[ci] = 1
        zsum[ci] += z
        zn[ci]++
        ztot += z
        n++
      }
    }
    home = P.slice(0, n * 3)
    off = new Float32Array(n * 3)
    vel = new Float32Array(n * 3)
    zs = Z.slice(0, n)
    jc = new Float32Array(n)
    js = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      jc[i] = Math.cos(J[i])
      js[i] = Math.sin(J[i])
    }
    active = new Int32Array(n)
    on = new Uint8Array(n)
    nActive = 0
    R = clamp(0.12 * headH, 40, 130) // the scatter's reach
    leash = 1 / (LEASH * sp) ** 2
    const fg = new BufferGeometry()
    fg.setAttribute('position', new BufferAttribute(home, 3))
    fg.setAttribute('aNormal', new BufferAttribute(N.slice(0, n * 3), 3))
    fg.setAttribute('aSurf', new BufferAttribute(A.slice(0, n * 4), 4))
    fg.setAttribute('aFade', new BufferAttribute(F.slice(0, n), 1))
    offAttr = new BufferAttribute(off, 3).setUsage(DynamicDrawUsage)
    fg.setAttribute('aOffset', offAttr)
    face.geometry.dispose()
    face.geometry = fg
    faceU.uSp.value = sp
    // The light's hot spot and wash, and how far in front of the face it hangs, keep to the head.
    faceU.uReach.value.set(0.28 * headH, 0.9 * headH)
    lift = 0.2 * headH
    const zmean = n ? ztot / n : 0
    depth = new Float32Array(ow * oh)
    for (let i = 0; i < depth.length; i++) depth[i] = zn[i] ? zsum[i] / zn[i] : zmean
    for (let pass = 0; pass < 3; pass++) {
      const g = depth.slice()
      for (let y = 1; y < oh - 1; y++)
        for (let x = 1; x < ow - 1; x++) {
          const i = y * ow + x
          g[i] = (depth[i - ow - 1] + depth[i - ow] + depth[i - ow + 1] + depth[i - 1] + depth[i] + depth[i + 1] + depth[i + ow - 1] + depth[i + ow] + depth[i + ow + 1]) / 9
        }
      depth = g
    }
    orbit.x = f.x + ((hx0 + hx1) / 2) * fw
    orbit.y = f.eye
    orbit.rx = 0.3 * (hx1 - hx0) * fw
    orbit.ry = 0.26 * headH
    orbit.cy = f.y + ((hy0 + hy1) / 2) * fh
    orbit.ex = 0.72 * (hx1 - hx0) * fw
    orbit.ey = 0.66 * headH
    o.onCount?.(n)

    // Grow the coarse map by two cells, so the rain keeps clear of the outline.
    for (let pass = 0; pass < 2; pass++) {
      const g = occ.slice()
      for (let y = 0; y < oh; y++)
        for (let x = 0; x < ow; x++)
          if (!occ[y * ow + x] && ((x > 0 && occ[y * ow + x - 1]) || (x < ow - 1 && occ[y * ow + x + 1]) || (y > 0 && occ[(y - 1) * ow + x]) || (y < oh - 1 && occ[(y + 1) * ow + x]))) g[y * ow + x] = 1
      occ = g
    }

    // The rain: columns at irregular gaps, far behind the head, most of them faint.
    const zR = -0.5 * H, kR = (D - zR) / D
    const rows = Math.ceil(H / CELL) + 1
    const xs: number[] = []
    for (let x = 4 + rand() * 8; x < W; x += 10 + rand() * 24) xs.push(x)
    const RP = new Float32Array(xs.length * rows * 3), RC = new Float32Array(xs.length * rows * 4), RA = new Float32Array(xs.length * rows * 3)
    let m = 0
    for (const x of xs) {
      const speed = 3 + rand() * 9, phase = rand(), strength = 0.3 + 0.7 * rand() ** 1.5, tail = 5 + rand() * 20
      for (let r = 0; r < rows; r++) {
        const y = (r + 0.5) * CELL
        RP[m * 3] = (x - W / 2) * kR
        RP[m * 3 + 1] = (H / 2 - y) * kR
        RP[m * 3 + 2] = zR
        RC[m * 4] = speed
        RC[m * 4 + 1] = phase
        RC[m * 4 + 2] = strength * (1 - 0.8 * smooth(remap(y, 0.6 * H, 0.95 * H))) // the terrain takes over below
        RC[m * 4 + 3] = tail
        RA[m * 3] = r
        RA[m * 3 + 1] = rand()
        RA[m * 3 + 2] = occ[Math.min(oh - 1, Math.floor(y / OC)) * ow + Math.min(ow - 1, Math.floor(x / OC))]
        m++
      }
    }
    const rg = new BufferGeometry()
    rg.setAttribute('position', new BufferAttribute(RP, 3))
    rg.setAttribute('aCol', new BufferAttribute(RC, 4))
    rg.setAttribute('aCell', new BufferAttribute(RA, 3))
    rain.geometry.dispose()
    rain.geometry = rg
    rainU.uRows.value = rows
    rainU.uGlyph.value = CELL

    // The terrain starts a little above the chin.
    horizon = clamp(f.y + hy1 * fh - 0.12 * H, 0.5 * H, 0.8 * H)
    landU.uRes.value.set(W, H)
  }

  // ── Pointer: where the light is, and what scatters the dots ──
  let rawX = 0, rawY = 0, has = false, inside = false, hold = 0
  let lx = 0, ly = 0
  let qx = 0, qy = 0, pqx = 0, pqy = 0, ux = 0, uy = 0, strength = 0 // the scatter's pointer
  const onMove = (e: PointerEvent) => {
    if (!has) {
      lx = e.clientX // the light glides over from where it was drifting, not from a corner
      ly = e.clientY
    }
    // A first move, a return to the window or a new touch scatters from where it is, never with a
    // sweep in from where the pointer was last seen.
    if (!has || !inside || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) {
      qx = pqx = e.clientX
      qy = pqy = e.clientY
      ux = uy = 0
    }
    rawX = e.clientX
    rawY = e.clientY
    has = inside = true
    if (e.pointerType !== 'mouse') hold = performance.now() + HOLD_MS
  }
  const onEnd = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return
    inside = false
    hold = performance.now() + HOLD_MS // the light stays where the finger left it a while
  }
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) inside = false
  }
  const onBlur = () => {
    inside = false
  }

  // ── The scatter ──
  // The pointer in the face's space: on the plane z = 0 at (c0x, c0y); at depth z, c0 + k·z.
  let c0x = 0, c0y = 0, kx = 0, ky = 0
  const ray = new Vector3(), org = new Vector3(), inv = new Matrix4()
  function cursor() {
    ray.set((qx / W) * 2 - 1, 1 - (qy / H) * 2, 0.5).unproject(camera)
    org.copy(camera.position)
    ray.sub(org)
    inv.copy(face.matrixWorld).invert()
    org.applyMatrix4(inv)
    ray.transformDirection(inv)
    const t = -org.z / ray.z
    c0x = org.x + ray.x * t
    c0y = org.y + ray.y * t
    kx = ray.x / ray.z
    ky = ray.y / ray.z
  }

  /** Wakes the resting points within reach of the pointer. */
  function gather() {
    const R2 = R * R
    for (let i = 0; i < n; i++) {
      if (on[i]) continue
      const j = i * 3, z = home[j + 2]
      const dx = home[j] - c0x - kx * z, dy = home[j + 1] - c0y - ky * z
      if (dx * dx + dy * dy < R2) {
        on[i] = 1
        active[nActive++] = i
      }
    }
  }

  let lo = 0, hi = -1 // the range of points written this frame
  /** One fixed step for the points in motion; those home again drop out, exactly at rest. */
  function step(dt: number) {
    const R2 = R * R, push = PUSH * SPRING * R * strength
    const speed = Math.hypot(ux, uy), swirl = SWIRL * (speed / (speed + 500))
    let w = 0
    for (let a = 0; a < nActive; a++) {
      const i = active[a], j = i * 3
      if (i < lo) lo = i
      if (i > hi) hi = i
      let ox = off[j], oy = off[j + 1], oz = off[j + 2]
      let vx = vel[j], vy = vel[j + 1], vz = vel[j + 2]
      const k = SPRING * (1 + (ox * ox + oy * oy + oz * oz) * leash) // the leash
      let fx = -k * ox - DAMP * vx
      let fy = -k * oy - DAMP * vy
      let fz = -k * oz - DAMP * vz
      const z = home[j + 2] + oz
      const dx = home[j] + ox - c0x - kx * z, dy = home[j + 1] + oy - c0y - ky * z
      const r2 = dx * dx + dy * dy
      if (push > 0 && r2 < R2) {
        const r = Math.sqrt(r2) + 1e-3, q = 1 - r / R, f = push * 6.75 * (r / R) * q * q * (1 + VARY * zs[i])
        // Outward, a little askew for each dot.
        const ax = dx / r, ay = dy / r, nx = ax * jc[i] - ay * js[i], ny = ax * js[i] + ay * jc[i]
        // Around the pointer, the way it is going: the flow past a moving finger.
        const t = f * swirl * (ux * ny - uy * nx > 0 ? 1 : -1)
        fx += f * nx - ny * t
        fy += f * ny + nx * t
        fz += f * ZPUSH * zs[i]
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
  let raf = 0, last = 0, inView = false, hidden = false, dead = false
  let start = 0, acc = 0, dirty = false, dirtyAt = 0
  let drive = 0, tiltX = 0, tiltY = 0, lz = NaN
  const born = performance.now()

  /** The portrait's depth under a point of the screen (bilinear on the coarse grid). */
  function depthAt(x: number, y: number) {
    const gx = clamp(x / OC - 0.5, 0, ow - 1.001), gy = clamp(y / OC - 0.5, 0, oh - 1.001)
    const x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0, i = y0 * ow + x0
    return (depth[i] * (1 - tx) + depth[i + 1] * tx) * (1 - ty) + (depth[i + ow] * (1 - tx) + depth[i + ow + 1] * tx) * ty
  }

  const tick = (now: number) => {
    if (!inView || dead) {
      raf = 0
      return
    }
    raf = requestAnimationFrame(tick)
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
    if (!start) start = now // the fade starts on the first frame on screen
    const T = (now - born) / 1000

    // The light: under the pointer (smoothed), or drifting around the face without one.
    const k = 1 - Math.exp(-dt * 10)
    lx += (rawX - lx) * k
    ly += (rawY - ly) * k
    const present = has && (inside || now < hold)
    drive += ((present ? 1 : 0) - drive) * (1 - Math.exp(-dt * (present ? 4 : 1.2)))
    const ox = orbit.x + orbit.rx * Math.cos(T * 0.31), oy = orbit.y + orbit.ry * Math.sin(T * 0.47 + 0.6)
    const sx = ox + (lx - ox) * drive, sy = oy + (ly - oy) * drive
    // On the face the light is under the pointer; off it, it waits at the edge of an ellipse
    // around the head on the pointer's side, so the face is always raked from where it is.
    let fx = sx, fy = sy
    const ex = (sx - orbit.x) / orbit.ex, ey = (sy - orbit.cy) / orbit.ey, er = Math.hypot(ex, ey)
    if (er > 1) {
      fx = orbit.x + (ex / er) * orbit.ex
      fy = orbit.cy + (ey / er) * orbit.ey
    }
    const e = smooth(p)
    camera.position.set(0, 0, D * (1 - 0.32 * e))
    camera.updateMatrixWorld()
    const zw = depthAt(fx, fy) + lift // a hand's breadth in front of what is under it
    lz = Number.isNaN(lz) ? zw : lz + (zw - lz) * (1 - Math.exp(-dt * 6))
    const reach = (camera.position.z - lz) * Math.tan(HALF_FOV)
    light.set(((fx / W) * 2 - 1) * reach * (W / H), (1 - (fy / H) * 2) * reach, lz)
    faceU.uPower.value.set(0.95 + 0.5 * drive, 0.3 + 0.15 * drive)
    rainU.uGlow.value.set((sx / W) * 2 - 1, 1 - (sy / H) * 2, W / H)

    // The view: a slight turn toward the pointer (on touch screens, a slow sway instead), the
    // cloud drifting up with the scroll, more slowly than the page.
    const kt = 1 - Math.exp(-dt * 2.6)
    tiltX += ((hover && present ? (rawX / W) * 2 - 1 : 0) - tiltX) * kt
    tiltY += ((hover && present ? (rawY / H) * 2 - 1 : 0) - tiltY) * kt
    const swayY = hover ? 0 : 0.05 * Math.sin(T * 0.33), swayX = hover ? 0 : 0.025 * Math.sin(T * 0.27 + 1.3)
    view.position.y = 0.16 * H * p
    view.rotation.set(0.06 * tiltY + swayX, 0.11 * tiltX + swayY, 0)
    view.updateMatrixWorld()

    // The scatter's pointer, smoothed against the frame rate, and its velocity (y up, as in the
    // face's space). The push follows the speed, so the dots settle home under a resting pointer.
    const kq = 1 - Math.exp(-dt * 18)
    qx += (rawX - qx) * kq
    qy += (rawY - qy) * kq
    const kv = 1 - Math.exp(-dt * 10)
    ux += ((qx - pqx) / dt - ux) * kv
    uy += ((pqy - qy) / dt - uy) * kv
    pqx = qx
    pqy = qy
    const want = present ? smooth(remap(Math.hypot(ux, uy), 40, FULL)) * (1 - smooth(remap(p, 0.04, 0.4))) : 0
    strength += (want - strength) * (1 - Math.exp(-dt * (want > strength ? 10 : 4)))
    if (want === 0 && strength < 0.002) strength = 0
    // The points near the pointer, and those still on their way home.
    if (strength > 0 || nActive > 0) {
      cursor()
      if (strength > 0) gather()
      lo = n
      hi = -1
      acc += dt
      let steps = 0
      while (acc >= STEP && steps < 8) {
        step(STEP)
        acc -= STEP
        steps++
      }
      if (steps === 8) acc = 0
      if (hi >= lo) {
        offAttr.clearUpdateRanges()
        offAttr.addUpdateRange(lo * 3, (hi - lo + 1) * 3)
        offAttr.needsUpdate = true
      }
    } else acc = 0

    // The cloud fades in (the rain and the terrain a little behind it), then a scan line passes
    // down the face every PERIOD_MS.
    const since = now - start
    const ph = since - 5000
    faceU.uScan.value = ph > 0 && ph % PERIOD_MS < SWEEP_MS ? 1.15 - (2.3 * (ph % PERIOD_MS)) / SWEEP_MS : -9
    const alpha = (1 - smooth(remap(p, 0.1, 0.7))) * themeProgress() // gone by the time the title is mid-screen
    const intro = smooth(remap(since, 300, 2200))
    faceU.uAlpha.value = alpha * smooth(clamp01(since / FADE_MS))
    // The rain and the terrain go sooner: the essays come up through them.
    rainU.uAlpha.value = alpha * intro * (1 - smooth(remap(p, 0.04, 0.45)))
    landU.uAlpha.value = alpha * intro * (1 - smooth(remap(p, 0.02, 0.32)))
    shared.uTime.value = T

    const top = horizon - 0.16 * H * p
    landU.uHorizon.value = top
    landU.uTop.value = 1 - (2 * Math.max(0, top)) / H
    landU.uGlow.value.set(sx, sy, 0.35 + 0.45 * drive)
    landU.uDrift.value.set(-0.25 * tiltX - 0.1 * swayY, 0.08 * tiltY)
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
  const io = new IntersectionObserver(([en]) => {
    inView = en.isIntersecting
    if (!inView) show(false) // the last frame drawn must not stay up once the landing has gone
    if (inView && !raf && !dead) {
      last = 0
      raf = requestAnimationFrame(tick)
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
    face.geometry.dispose()
    rain.geometry.dispose()
    landGeo.dispose()
    faceMat.dispose()
    rainMat.dispose()
    landMat.dispose()
    atlas.dispose()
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
