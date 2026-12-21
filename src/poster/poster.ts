/**
 * Worldview's landing: the owner's side profile as a psychedelic poster, drawn live by one fragment
 * shader (raw WebGL 2, no three.js).
 *
 * The composition (baked by scripts/bake-poster.py into the maps it samples): the head on cream
 * paper with its hair turned into a flat colour, copies of the head nested into the ear, each
 * smaller by K (log-polar bands around the ear: a point's band is log(r / R(θ)) / log K, R being
 * the head's outline around the ear), every copy's face a duotone of the photograph in its own
 * colour, ENIGMATIC lettered around the outer band and "enigmatic" around the next two, the shirt
 * in wavy stripes, and two rings of colour round the silhouette. The paper itself is left
 * transparent: the page's own canvas colour shows through it.
 *
 * Dye: round the figure, the colours flow straight out of the head in bands, like smoke in water:
 * turquoise against the head (the colour of its outer ring), then blue, violet, pink, red, amber,
 * each band one colour all the way round, widening as it goes and creeping slowly outward. The
 * band edges billow and curl (broad billows and fine curls, more the further out), the hues
 * shimmer a little toward their neighbours with a thin sheen along each band's edge (iridescent,
 * like a film of oil), saturated against the head and paler out to the paper (gone by DYE crop
 * px), twisted round the head more the further out, and moved more by the pointer further out. On arrival
 * it spills out from behind the head (the face side last) like dye soaking into cloth: a ragged,
 * fibrous front with a deeper tide line, fast at first and then slowing (SPILL_MS).
 *
 * Goo: everything but the face itself moves (the face stays a crisp photograph; the hair, the
 * bands and the copies in them, the lettering, the stripes and the rings take the motion, fading
 * out over the last few pixels before the skin). The motion is a displacement field on a coarse
 * grid of nodes in screen space, computed here each frame and uploaded as a small RG16F texture:
 *
 *  - a very slow, light sway: the curl of a drifting noise field, so the colours swirl a few
 *    pixels around like something thick, without ever bunching up;
 *  - the pointer: a moving pointer drags the nodes near it along its path (more the faster it
 *    goes; a slow or resting pointer barely stirs it) and, as its path curves, twists them round
 *    the way it turns. Each node is a damped spring pulled home and coupled to its neighbours, so
 *    the disturbance spreads a little and wobbles back like jelly. The simulation sleeps once
 *    everything is home.
 *
 * The poster fades in once the theme flip has landed (`when`), the sway settling from a larger
 * swell as it does. It draws only while the landing is on screen, at 30 fps while nothing but the
 * sway moves. Leaving the route disposes every GL object and drops the context. Under reduced
 * motion, without WebGL 2, or if the maps or the context fail, PosterHero shows the still instead.
 */
import { reportBroken } from '../lib/media'
import { DYE, frame, POSTER } from './frame'

export type PosterOptions = {
  /** The landing section: the pointer stirs the poster only over it. */
  hero: HTMLElement
  /** The baked maps (scripts/bake-poster.py), resolved against the base path. */
  maps: { masks: string; photo: string; word: string }
  /** Schedules the start (the poster waits for the theme flip to land). Returns a cancel. */
  when: (start: () => void) => () => void
  /** No WebGL 2, a failed load or a lost context: show the still instead. */
  onFail: () => void
}

// The goo, in CSS px and s. A spring of about 0.75 Hz, damped to a third of critical so it
// wobbles home slowly; neighbours pull on each other (COUPLE), so a disturbance spreads a little.
const CELL = 24 // between nodes
const STEP = 1 / 120
const SPRING = 22
const DAMP = 3.2
const COUPLE = 26
const DRAG = 0.5 // a fast pass moves the nodes under it about a fifth of the reach
const STIR = 0.8 // the twist as the pointer's path turns
const FULL = 1100 // px/s: at this speed and over the pointer stirs at full strength
const REACH = 88 // σ of the pointer's reach, at scale 1
const MAXD = 44 // no node moves further than this, at scale 1
// The sway, in crop px and s.
const SWAY = 3.6 // amplitude
const SWAY_L = 230 // wavelength
const SWAY_T = 0.05 // drift through the noise, per s
const SETTLE_MS = 2600 // the sway starts SWELL times larger and settles to SWAY
const SWELL = 2.6
const FADE_MS = 1100
const IDLE_MS = 1200 // after this long with nothing but the sway moving, draw at 30 fps
// The dye's spill on arrival: it soaks out from behind the head, fast at first, then slowing.
const SPILL_DELAY = 250
const SPILL_MS = 7000

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
const smooth = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

// ── Noise for the sway: improved Perlin noise in 3D, seeded ──────────────────────────────
const PERM = (() => {
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  const out = new Uint8Array(512)
  for (let i = 0; i < 512; i++) out[i] = p[i & 255]
  return out
})()
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function grad(h: number, x: number, y: number, z: number) {
  const k = h & 15
  const u = k < 8 ? x : y
  const v = k < 4 ? y : k === 12 || k === 14 ? x : z
  return (k & 1 ? -u : u) + (k & 2 ? -v : v)
}
function noise3(x: number, y: number, z: number) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z)
  const X = fx & 255, Y = fy & 255, Z = fz & 255
  x -= fx
  y -= fy
  z -= fz
  const u = fade(x), v = fade(y), w = fade(z)
  const P = PERM
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z
  return lerp(
    lerp(lerp(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), lerp(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
    lerp(lerp(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), lerp(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v),
    w,
  )
}

// ── Shaders ───────────────────────────────────────────────────────────────────────────────
const VERT = `#version 300 es
in vec2 aCorner;
uniform vec4 uQuad; // the poster's box on the canvas, CSS px: x, y, w, h
uniform vec2 uView; // the canvas, CSS px
void main() {
  vec2 p = (uQuad.xy + aCorner * uQuad.zw) / uView * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uMasks;   // R the silhouette, G the skin, B the shirt (distance fields); A 1 - the stripe field
uniform sampler2D uPhoto;   // the photograph's luminance, levelled on the skin
uniform sampler2D uWord;    // the words, as distance fields
uniform sampler2D uOutline; // the head's radius around the ear, per angle
uniform sampler2D uArc;     // arc length along the lettered arc, per angle
uniform sampler2D uFlow;    // the goo's displacement, CSS px, on the node grid

uniform float uDpr;
uniform float uViewH;   // the canvas's height, device px
uniform vec2 uOrigin;   // the crop's top-left on the canvas, CSS px
uniform float uScale;   // CSS px per crop px
uniform vec2 uSize;     // the crop, px
uniform vec2 uCentre;   // the ear, crop px
uniform float uK;
uniform vec2 uArcAng;   // the lettered arc, radians
uniform vec4 uRect0;    // ENIGMATIC's letter box in the atlas, px
uniform vec4 uRect1;    // enigmatic's
uniform vec2 uAtlas;    // the atlas, px
uniform vec3 uRange;    // field ranges, px: silhouette, skin and shirt, words
uniform vec2 uFlowGrid; // nodes across, down
uniform float uCell;    // CSS px between nodes
uniform float uAlpha;
uniform float uTime;    // s
uniform float uDye;     // the dye's reach beyond the head, crop px
uniform float uSpill;   // how far the spill has soaked so far, crop px

out vec4 frag;

const float TAU = 6.28318530718;
const vec3 INK = vec3(0.063, 0.067, 0.078);
const vec3 RED = vec3(1.0, 0.302, 0.180);
const vec3 AMBER = vec3(1.0, 0.722, 0.0);
const vec3 MINT = vec3(0.133, 0.827, 0.596);
const vec3 BLUE = vec3(0.239, 0.420, 1.0);
const vec3 PINK = vec3(1.0, 0.373, 0.635);
const vec3 VIOLET = vec3(0.482, 0.302, 1.0);
const float STRIPE = 26.0; // the shirt's stripes, crop px
const float RING1 = 16.0;  // violet ring round the silhouette, then mint to RING2
const float RING2 = 27.2;

// The bands from the outside in, and the colour each nested face is printed in.
vec3 band(int n) {
  int i = n % 8;
  if (i == 0 || i == 6) return RED;
  if (i == 1 || i == 7) return PINK;
  if (i == 2) return BLUE;
  if (i == 3) return MINT;
  if (i == 4) return AMBER;
  return VIOLET;
}
vec3 tint(int n) {
  int i = n % 4;
  if (i == 0) return BLUE;
  if (i == 1) return RED;
  if (i == 2) return AMBER;
  return PINK;
}
vec3 shirt(float f) {
  int i = int(mod(f, 4.0));
  if (i == 0) return VIOLET;
  if (i == 1) return PINK;
  if (i == 2) return INK;
  return AMBER;
}
// Ink in the shadows, the colour in the mid-tones, paler toward the highlights.
vec3 duo(float L, vec3 c) {
  return L < 0.55 ? mix(INK, c, L / 0.55) : mix(c, vec3(1.0), (L - 0.55) / 0.45 * 0.55);
}
float outline(float th) {
  return texture(uOutline, vec2(th / TAU + 0.5 / float(textureSize(uOutline, 0).x), 0.5)).r;
}
// Coverage of the inside (d < 0) of an edge over a ramp ±w wide.
float cover(float d, float w) {
  return clamp(0.5 - d / (2.0 * w), 0.0, 1.0);
}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, v = 0.0;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7;
    a *= 0.5;
  }
  return v / 0.9375;
}

// ── The dye round the head: bands of colour flowing straight out of it, like smoke in water ──
// The bands from the head outward: turquoise first (the colour of the head's outer ring), then on
// round the page's colours.
vec3 pal(int i) {
  i = i % 6;
  if (i == 0) return MINT;
  if (i == 1) return BLUE;
  if (i == 2) return VIOLET;
  if (i == 3) return PINK;
  if (i == 4) return RED;
  return AMBER;
}
// The colour at band coordinate b: each band holds its colour, blending into the next over its
// last quarter.
vec3 bands(float b) {
  float i = floor(b), f = smoothstep(0.74, 1.0, fract(b));
  return mix(pal(int(i)), pal(int(i) + 1), f);
}
// p: crop px; dist: crop px beyond the head's outline; th: angle round the ear. Premultiplied.
vec4 dye(vec2 p, float dist, float th) {
  float x = clamp(dist / uDye, 0.0, 1.5); // 0 at the head, 1 where the dye runs out
  float T = uTime * 0.06;
  // The flow: the bands run out radially; their edges curl like smoke, more the further out,
  // and creep slowly outward. Two scales: broad billows and fine curls.
  vec2 dd = p - uCentre;
  float a = th + x * x * (0.9 + 0.25 * sin(uTime * 0.11));
  vec2 pp = vec2(cos(a), sin(a)) * length(dd);
  vec2 w1 = vec2(fbm(pp / 170.0 + vec2(0.0, T)), fbm(pp / 170.0 + vec2(4.1, 7.3) - T)) - 0.5;
  vec2 pw = pp / 60.0 + w1 * 2.6;
  float curl = fbm(pw + vec2(T * 1.6, -T)) - 0.5;
  float amp = 8.0 + 90.0 * x + 110.0 * x * x;
  float fine = fbm(pw * 2.7 + curl * 3.0 - vec2(0.0, T * 2.0)) - 0.5; // the small curls, like smoke
  float r = dist + amp * (w1.x * 1.4 + curl * 1.1 + fine * 0.45) - uTime * 9.0 * x;
  float b = max(r, 0.0) / (46.0 + 44.0 * x); // the bands widen as they go
  // Iridescence, like a film of oil: each band's hue shimmers a little toward its neighbours,
  // drifting round the head, and a thin bright sheen runs along each band's outer edge (none right
  // against the head, which stays turquoise).
  float near = smoothstep(0.0, 0.08, x);
  float sh = ((fbm(pw * 1.3 + vec2(2.0, T)) - 0.5) * 0.36 + 0.08 * sin(th * 3.0 + uTime * 0.3)) * near;
  vec3 c = bands(b + sh);
  float fb = fract(b + sh);
  float sheen = smoothstep(0.84, 0.92, fb) * (1.0 - smoothstep(0.92, 0.99, fb)) * near;
  c = mix(c, vec3(1.0), sheen * 0.45);
  // Saturated against the head, paler and paler out to the paper.
  c = mix(c, vec3(1.0), 0.03 + 0.8 * smoothstep(0.0, 0.85, x));
  float alpha = 1.0 - smoothstep(0.5, 1.0, x + 0.18 * curl);
  // The spill: from behind the head first (the face last), with a ragged, fibrous front and a
  // deeper tide line where it is still soaking in.
  float lag = dist + 110.0 * (1.0 + cos(th)) + 100.0 * (fbm(p / 34.0) - 0.5);
  float wet = smoothstep(uSpill, uSpill - 30.0, lag);
  float rim = smoothstep(uSpill - 170.0, uSpill - 12.0, lag) * wet;
  c = mix(c, c * c * 0.9, rim * 0.6);
  alpha *= wet;
  return vec4(c * alpha, alpha);
}

void main() {
  vec2 css = vec2(gl_FragCoord.x, uViewH - gl_FragCoord.y) / uDpr;
  vec2 q = (css - uOrigin) / uScale;
  q.y = min(q.y, uSize.y - 0.5); // the shirt runs on below the photograph
  float aa = 0.6 / (uScale * uDpr); // edges ramp over about a device pixel (in crop px)

  // How far the goo moves this point: not at all on the face, fully a little away from it and in
  // the heads nested in the ear.
  float skinQ = (textureLod(uMasks, q / uSize, 0.0).g - 0.5) * 2.0 * uRange.y;
  vec2 dq = q - uCentre;
  float thq = atan(dq.y, dq.x);
  float sq = length(dq) / outline(thq < 0.0 ? thq + TAU : thq);
  float amt = clamp(smoothstep(0.0, 24.0, skinQ) + 1.0 - smoothstep(uK * 0.93, uK * 1.03, sq), 0.0, 1.0);
  vec2 flow = texture(uFlow, (css / uCell + 0.5) / uFlowGrid).rg;
  vec2 w = q - amt * flow / uScale;
  w.y = min(w.y, uSize.y - 0.5);
  vec2 dwx = dFdx(w), dwy = dFdy(w);

  // Which head this point belongs to: 0 the head itself, 1 the first copy in the ear, …
  vec2 d = w - uCentre;
  float th = atan(d.y, d.x);
  th = th < 0.0 ? th + TAU : th;
  float lam = log(max(length(d), 1e-3) / outline(th)) / log(uK);
  float fw = max(fwidth(lam), 1e-4);
  int n = int(clamp(floor(lam), 0.0, 14.0));
  float t = lam - float(n); // 0 at the band's outer edge, 1 at its inner edge (negative outside the outline)

  // The lettering: along the arc over the crown, across the band.
  float a0 = uArcAng.x, a1 = uArcAng.y;
  float thw = th < 0.5 * (a0 + a1) - 0.5 * TAU ? th + TAU : th; // the angle's seam sits opposite the arc
  float ar = (thw - a0) / (a1 - a0);
  float u = texture(uArc, vec2(clamp(ar, 0.0, 1.0) * (255.0 / 256.0) + 0.5 / 256.0, 0.5)).r + (ar - clamp(ar, 0.0, 1.0));
  vec4 rc = n == 0 ? uRect0 : uRect1;
  vec2 at = rc.xy + vec2(u, (t - 0.07) / 0.86) * rc.zw;
  at = clamp(at, rc.xy - 4.0, rc.xy + rc.zw + 4.0);
  vec2 atx = dFdx(at), aty = dFdy(at);
  float field = textureGrad(uWord, at / uAtlas, atx / uAtlas, aty / uAtlas).r;
  float e = clamp(0.75 * max(length(atx), length(aty)) / (2.0 * uRange.z), 0.02, 0.5);
  float ink = smoothstep(0.5 - e, 0.5 + e, field);
  ink *= step(float(n), 2.0) * step(-0.02, ar) * step(ar, 1.02) * step(0.02, t) * step(t, 0.98);

  // The head itself at this point: hair, skin, shirt, rings.
  vec4 m = texture(uMasks, w / uSize);
  // Off the crop's sides and top there is no figure (the maps' edge texels would smear out).
  float box = max(max(-w.x, w.x - uSize.x), -w.y);
  float dP = max((m.r - 0.5) * 2.0 * uRange.x, box);
  float dS = max((m.g - 0.5) * 2.0 * uRange.y, box);
  float dSh = max((m.b - 0.5) * 2.0 * uRange.y, box);
  float fs = (1.0 - m.a) * 255.0 / STRIPE + 0.5; // the field clamps to 0 near the edge: that is mid-stripe
  float fws = max(fwidth(fs), 1e-4);
  float L0 = texture(uPhoto, w / uSize).r;

  // Two heads share the pixels along a band's edge: this one and the one across the nearer edge.
  bool inner = t > 0.5;
  int nb = inner ? n + 1 : n - 1;
  float cov = (n == 0 && !inner) ? 1.0 : clamp((inner ? float(n) + 1.0 - lam : lam - float(n)) / fw + 0.5, 0.0, 1.0);

  vec4 col = vec4(0.0);
  for (int k = 0; k < 2; k++) {
    int h = k == 0 ? n : nb;
    float share = k == 0 ? cov : 1.0 - cov;
    if (share <= 0.0 || h < 0) continue;
    vec4 c;
    if (h == 0) {
      vec3 hair = mix(RED, INK, k == 0 ? ink : 0.0);
      vec3 body = mix(hair, duo(L0, BLUE), cover(dS, aa));
      float g = fract(fs), i = floor(fs);
      vec3 stripe = mix(shirt(i + (g < 0.5 ? -1.0 : 1.0)), shirt(i), clamp((g < 0.5 ? g : 1.0 - g) / fws + 0.5, 0.0, 1.0));
      body = mix(body, stripe, cover(dSh, aa));
      float inside = cover(dP, aa);
      float ring = cover(dP - RING2, aa);
      vec3 ringC = mix(VIOLET, MINT, 1.0 - cover(dP - RING1, aa));
      c = vec4(inside * body + (1.0 - inside) * ring * ringC, inside + (1.0 - inside) * ring);
    } else {
      float s = pow(uK, -float(h));
      vec2 p = (uCentre + d * s) / uSize;
      vec2 gx = dwx * s / uSize, gy = dwy * s / uSize;
      float skin = (textureGrad(uMasks, p, gx, gy).g - 0.5) * 2.0 * uRange.y;
      float L = textureGrad(uPhoto, p, gx, gy).r;
      vec3 hair = mix(band(h), INK, k == 0 ? ink : 0.0);
      c = vec4(mix(hair, duo(L, tint(h)), cover(skin, aa * s)), 1.0);
    }
    col += c * share;
  }

  col *= uAlpha;
  // The dye, under the figure and its rings. The goo moves it more the further out it is.
  if (col.a < 0.999) {
    vec2 qd = q - uCentre;
    float thd = atan(qd.y, qd.x);
    thd = thd < 0.0 ? thd + TAU : thd;
    float xq = clamp((length(qd) - outline(thd)) / uDye, 0.0, 1.0);
    vec2 wd = q - flow * (1.0 + 1.5 * xq) / uScale;
    vec2 e = wd - uCentre;
    float the = atan(e.y, e.x);
    the = the < 0.0 ? the + TAU : the;
    float dist = max(length(e) - outline(the), 0.0);
    if (dist < uDye * 1.2) col += dye(wd, dist, the) * (1.0 - col.a);
  }
  // A little grain, as if printed (or dyed into cloth).
  col.rgb += (hash(gl_FragCoord.xy) - 0.5) * 0.055 * col.a;
  frag = clamp(col, 0.0, 1.0);
}`

// ── Loading ───────────────────────────────────────────────────────────────────────────────
type Maps = { masks: HTMLImageElement; photo: HTMLImageElement; word: HTMLImageElement }
const loaded = new Map<string, Promise<Maps>>()

function image(src: string) {
  const img = new Image()
  img.decoding = 'async'
  img.src = src
  return img.decode().then(
    () => img,
    (err) => {
      reportBroken(img, 'Worldview poster map')
      throw err
    },
  )
}

function loadMaps(m: PosterOptions['maps']) {
  const key = `${m.masks}|${m.photo}|${m.word}`
  let job = loaded.get(key)
  if (!job) {
    job = Promise.all([image(m.masks), image(m.photo), image(m.word)]).then(([masks, photo, word]) => ({ masks, photo, word }))
    job.catch(() => loaded.delete(key))
    loaded.set(key, job)
  }
  return job
}

/** Starts the poster on `canvas` once the maps are in and `when` says go. Returns dispose. */
export function createPoster(canvas: HTMLCanvasElement, o: PosterOptions) {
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
          console.warn('[poster] could not start', err)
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

function run(canvas: HTMLCanvasElement, maps: Maps, o: PosterOptions) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) throw new Error('no WebGL 2')

  // ── Program ──
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    return s
  }
  const prog = gl.createProgram()!
  const vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG)
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog) ?? 'link')
  gl.useProgram(prog)
  const U = (name: string) => gl.getUniformLocation(prog, name)

  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const loc = gl.getAttribLocation(prog, 'aCorner')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  // ── Textures ──
  // Data, not pictures: no colour management and no premultiplying on the way in.
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  const textures: WebGLTexture[] = []
  const texture = (unit: number, name: string, wrap: number, mips: boolean, upload: () => void) => {
    const t = gl.createTexture()!
    textures.push(t)
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    upload()
    if (mips) gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(U(name), unit)
    return t
  }
  texture(0, 'uMasks', gl.CLAMP_TO_EDGE, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, maps.masks))
  texture(1, 'uPhoto', gl.CLAMP_TO_EDGE, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, maps.photo))
  texture(2, 'uWord', gl.CLAMP_TO_EDGE, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, maps.word))
  const table = (v: number[]) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, v.length, 1, 0, gl.RED, gl.FLOAT, new Float32Array(v))
  texture(3, 'uOutline', gl.REPEAT, false, table(POSTER.outline))
  texture(4, 'uArc', gl.CLAMP_TO_EDGE, false, table(POSTER.arc.length))
  const flowTex = texture(5, 'uFlow', gl.CLAMP_TO_EDGE, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, 1, 1, 0, gl.RG, gl.FLOAT, new Float32Array(2)))

  // ── Constant uniforms ──
  const [cw, ch] = POSTER.size
  gl.uniform2f(U('uSize'), cw, ch)
  gl.uniform2f(U('uCentre'), POSTER.centre[0], POSTER.centre[1])
  gl.uniform1f(U('uK'), POSTER.k)
  gl.uniform2f(U('uArcAng'), POSTER.arc.from, POSTER.arc.to)
  gl.uniform4fv(U('uRect0'), POSTER.words.rects[0])
  gl.uniform4fv(U('uRect1'), POSTER.words.rects[1])
  gl.uniform2f(U('uAtlas'), POSTER.words.size[0], POSTER.words.size[1])
  gl.uniform3f(U('uRange'), POSTER.range.person, POSTER.range.skin, POSTER.range.word)
  gl.uniform1f(U('uCell'), CELL)
  gl.uniform1f(U('uDye'), DYE)
  const uTime = U('uTime'), uSpill = U('uSpill')
  const uQuad = U('uQuad'), uView = U('uView'), uDpr = U('uDpr'), uViewH = U('uViewH'), uOrigin = U('uOrigin'), uScale = U('uScale'), uFlowGrid = U('uFlowGrid'), uAlpha = U('uAlpha')

  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  gl.clearColor(0, 0, 0, 0)

  // ── Layout: the canvas, the poster's place on it, the node grid ──
  let W = 0, H = 0, dpr = 1, s = 1, ox = 0, oy = 0
  let gw = 0, gh = 0
  let x = new Float32Array(0), y = new Float32Array(0), vx = new Float32Array(0), vy = new Float32Array(0)
  let psi = new Float32Array(0), flow = new Float32Array(0)
  let dirty = true

  function layout() {
    dirty = false
    W = Math.max(1, canvas.clientWidth)
    H = Math.max(1, canvas.clientHeight)
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    const f = frame(W, H)
    s = f.s
    ox = f.x
    oy = f.y
    // The quad: the whole canvas (the dye spreads across it).
    gl!.uniform4f(uQuad, 0, 0, W, H)
    gl!.uniform2f(uView, W, H)
    gl!.uniform1f(uDpr, dpr)
    gl!.uniform1f(uViewH, canvas.height)
    gl!.uniform2f(uOrigin, ox, oy)
    gl!.uniform1f(uScale, s)
    // The node grid over the whole canvas; it starts at rest.
    gw = Math.ceil(W / CELL) + 2
    gh = Math.ceil(H / CELL) + 2
    const N = gw * gh
    x = new Float32Array(N)
    y = new Float32Array(N)
    vx = new Float32Array(N)
    vy = new Float32Array(N)
    psi = new Float32Array(N)
    flow = new Float32Array(N * 2)
    awake = false
    gl!.activeTexture(gl!.TEXTURE5)
    gl!.bindTexture(gl!.TEXTURE_2D, flowTex)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RG16F, gw, gh, 0, gl!.RG, gl!.FLOAT, flow)
    gl!.uniform2f(uFlowGrid, gw, gh)
  }

  // ── Pointer ──
  let has = false, fresh = false, cx = 0, cy = 0 // client position of the latest event
  let px = 0, py = 0, svx = 0, svy = 0, heading = 0, turn = 0, idleSince = 0
  const onMove = (e: PointerEvent) => {
    if (!has || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) fresh = true // no sweep in from where it was last seen
    has = true
    cx = e.clientX
    cy = e.clientY
  }
  const onLeave = () => {
    has = false
  }
  const onOut = (e: PointerEvent) => {
    if (!e.relatedTarget) has = false
  }

  // ── The goo ──
  let awake = false // the springs are moving
  let acc = 0

  function stir(dt: number) {
    if (!has) return
    const r = canvas.getBoundingClientRect()
    const nx = cx - r.left, ny = cy - r.top
    if (fresh) {
      fresh = false
      px = nx
      py = ny
      svx = svy = turn = 0
      return
    }
    const ix = (nx - px) / dt, iy = (ny - py) / dt
    px = nx
    py = ny
    const a = 1 - Math.exp(-dt / 0.06)
    svx += (ix - svx) * a
    svy += (iy - svy) * a
    const speed = Math.hypot(svx, svy)
    if (speed > 60) {
      const hd = Math.atan2(svy, svx)
      let dh = hd - heading
      dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI
      heading = hd
      turn += (clamp(dh / dt, -8, 8) - turn) * (1 - Math.exp(-dt / 0.12))
    } else turn *= Math.exp(-dt / 0.2)
    const g = smooth(speed / FULL)
    if (g < 0.004 || nx < -200 || ny < -200 || nx > W + 200 || ny > H + 200) return
    idleSince = performance.now()
    awake = true
    const sig = Math.max(60, REACH * s)
    const reach = 3 * sig
    const i0 = Math.max(0, Math.floor((nx - reach) / CELL)), i1 = Math.min(gw - 1, Math.ceil((nx + reach) / CELL))
    const j0 = Math.max(0, Math.floor((ny - reach) / CELL)), j1 = Math.min(gh - 1, Math.ceil((ny + reach) / CELL))
    const inv = 1 / (2 * sig * sig)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const rx = i * CELL - nx, ry = j * CELL - ny
        const f = Math.exp(-(rx * rx + ry * ry) * inv) * g * dt
        if (f < 1e-5) continue
        const k = j * gw + i
        // Dragged along the path, and twisted round the way the path turns.
        vx[k] += f * (DRAG * svx - STIR * turn * ry)
        vy[k] += f * (DRAG * svy + STIR * turn * rx)
      }
    }
  }

  function step(h: number) {
    let energy = 0
    const lim = MAXD * s
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const k = j * gw + i
        const l = i > 0 ? k - 1 : k, r = i < gw - 1 ? k + 1 : k, u = j > 0 ? k - gw : k, d = j < gh - 1 ? k + gw : k
        const ax = -SPRING * x[k] - DAMP * vx[k] + COUPLE * (x[l] + x[r] + x[u] + x[d] - 4 * x[k])
        const ay = -SPRING * y[k] - DAMP * vy[k] + COUPLE * (y[l] + y[r] + y[u] + y[d] - 4 * y[k])
        vx[k] += ax * h
        vy[k] += ay * h
        energy += vx[k] * vx[k] + vy[k] * vy[k] + SPRING * (x[k] * x[k] + y[k] * y[k])
      }
    }
    for (let k = 0; k < x.length; k++) {
      x[k] = clamp(x[k] + vx[k] * h, -lim, lim)
      y[k] = clamp(y[k] + vy[k] * h, -lim, lim)
    }
    return energy
  }

  /** The displacement at every node: the springs plus the sway's curl. */
  function compose(T: number, swell: number) {
    const amp = SWAY * s * swell
    const zl = T * SWAY_T
    const L = SWAY_L * s
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) psi[j * gw + i] = noise3((i * CELL) / L, (j * CELL) / L, zl)
    const span = (2 * CELL) / L
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const k = j * gw + i
        const dy = (psi[j < gh - 1 ? k + gw : k] - psi[j > 0 ? k - gw : k]) / span
        const dx = (psi[i < gw - 1 ? k + 1 : k] - psi[i > 0 ? k - 1 : k]) / span
        flow[2 * k] = x[k] + amp * dy
        flow[2 * k + 1] = y[k] - amp * dx
      }
    }
    gl!.activeTexture(gl!.TEXTURE5)
    gl!.bindTexture(gl!.TEXTURE_2D, flowTex)
    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, gw, gh, gl!.RG, gl!.FLOAT, flow)
  }

  // ── Loop ──
  let raf = 0, last = 0, dead = false, inView = true, start = 0, odd = false
  function tick(now: number) {
    raf = 0
    if (dead || !inView) return
    raf = requestAnimationFrame(tick)
    if (dirty) layout()
    if (!start) start = now
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
    // Nothing but the sway moving for a while: every other frame is plenty.
    odd = !odd
    const calm = !awake && !has && now - idleSince > IDLE_MS
    if (calm && odd && now - start > SETTLE_MS) return
    last = now
    stir(dt)
    if (awake) {
      acc += dt
      let energy = 0
      while (acc >= STEP) {
        energy = step(STEP)
        acc -= STEP
      }
      if (energy < 1e-3 * x.length && now - idleSince > 300) {
        awake = false
        x.fill(0)
        y.fill(0)
        vx.fill(0)
        vy.fill(0)
      }
    } else acc = 0
    const since = now - start
    compose(now / 1000, 1 + (SWELL - 1) * (1 - smooth(since / SETTLE_MS)))
    gl!.uniform1f(uAlpha, smooth(since / FADE_MS))
    gl!.uniform1f(uTime, (now / 1000) % 1000)
    const k = clamp((since - SPILL_DELAY) / SPILL_MS, 0, 1)
    gl!.uniform1f(uSpill, -40 + (DYE + 420) * (1 - Math.pow(1 - k, 1.7)))
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
  }

  const ro = new ResizeObserver(() => {
    dirty = true
    if (inView && !raf && !dead) raf = requestAnimationFrame(tick)
  })
  const io = new IntersectionObserver(([en]) => {
    inView = en.isIntersecting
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
    removeEventListener('blur', onLeave)
    document.removeEventListener('pointerout', onOut)
    canvas.removeEventListener('webglcontextlost', lost)
    if (!gl!.isContextLost()) {
      textures.forEach((t) => gl!.deleteTexture(t))
      gl!.deleteBuffer(quad)
      gl!.deleteVertexArray(vao)
      gl!.deleteProgram(prog)
      gl!.deleteShader(vs)
      gl!.deleteShader(fs)
      gl!.getExtension('WEBGL_lose_context')?.loseContext() // drop the context now, not whenever the canvas is collected
    }
  }

  layout()
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerdown', onMove, { passive: true })
  addEventListener('blur', onLeave)
  document.addEventListener('pointerout', onOut, { passive: true })
  canvas.addEventListener('webglcontextlost', lost)
  ro.observe(canvas)
  io.observe(o.hero)
  raf = requestAnimationFrame(tick)
  return dispose
}
