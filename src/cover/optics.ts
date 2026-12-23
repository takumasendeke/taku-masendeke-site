import { GLASS_GLSL } from './glass'

/**
 * The shaders of the breaking glass (scene.ts draws with them; fracture.ts says what breaks where).
 *
 * The one idea behind them: the photograph is **behind** the glass, not printed on it. A hole in the
 * glass shows it plain, and every shard is a small window that bends whatever is behind it *now*:
 * its ribs squeeze the picture into slices, its tilt shifts it, the colours split a little, and the
 * further the shard is from the photograph the stronger all of that gets. So the picture slides and
 * streaks through the ribs as the glass turns, which is what makes it look like glass.
 *
 * Colours are display values (sRGB), like the cover's own shader.
 */

const FOV = 30
/** 1 / tan(half the field of view). */
export const LENS = 1 / Math.tan(((FOV / 2) * Math.PI) / 180)
/** Camera distance at which a pane one unit tall fills the view. */
export const D = 0.5 * LENS

/** Shared by every pass that draws the glass: where a vertex is at time uT. */
const MOTION = /* glsl */ `
precision highp float;
precision highp int;
uniform highp sampler2D uData; // the shards' numbers, a row each (fracture.ts)
uniform float uT;      // time: 0 the blow
uniform float uClock;  // seconds, for the slight drift of glass in mid-air
uniform float uThick;
uniform float uAspect;
in vec3 position;
in vec3 normal;
in vec2 aPiece;        // row, kind

const float GRAVITY = 12.0;

mat3 turn(vec3 k, float a) { // Rodrigues
  float c = cos(a), s = sin(a), u = 1.0 - c;
  return mat3(c + k.x * k.x * u, k.x * k.y * u + k.z * s, k.x * k.z * u - k.y * s,
              k.x * k.y * u - k.z * s, c + k.y * k.y * u, k.y * k.z * u + k.x * s,
              k.x * k.z * u + k.y * s, k.y * k.z * u - k.x * s, c + k.z * k.z * u);
}

vec4 row(int i) { return texelFetch(uData, ivec2(i, int(aPiece.x + 0.5)), 0); }

vec3 gAt;       // where the vertex is
mat3 gTurn;     // the shard's rotation
float gFlown;   // time since it came away
float gLoose;   // 0 whole pane .. 1 in the air
float gSeed;

void place() {
  vec4 a = row(0), b = row(1), c = row(2), d = row(3), e = row(4);
  gSeed = a.w;
  gFlown = max(0.0, uT - a.z);
  // It picks up speed over a moment rather than all at once.
  float go = gFlown - 0.03 * (1.0 - exp(-gFlown / 0.03));
  // The plate it belongs to settles at a slight angle once the cracks have cut it free.
  float settle = smoothstep(d.z, d.z + 0.05, uT);
  vec3 lean = e.xyz * settle;
  float drift = 0.05 * smoothstep(0.02, 0.15, gFlown) * sin(uClock * 0.7 + gSeed * 40.0);
  mat3 m = turn(c.xyz, b.w * go + drift);
  vec3 pivot = vec3(a.xy, -0.5 * uThick);
  // Standing, every point is drawn exactly in front of its place on the pane, the crests of the
  // ribs too, though they are nearer: so the pane lies on the cover's glass pixel for pixel.
  vec3 x = vec3(position.xy * (1.0 - position.z / ${D.toFixed(7)} * (1.0 - smoothstep(0.0, 0.05, gFlown))), position.z);
  // (Before it flies it stays put to the last bit, so no light leaks through a crack still to come.)
  if (gFlown > 0.0) x = pivot + m * (x - pivot);
  x += cross(lean, x - vec3(d.xy, 0.0)) + vec3(0.0, 0.0, d.w * settle);
  gAt = x + b.xyz * go - vec3(0.0, 0.5 * GRAVITY * gFlown * gFlown, 0.0);
  gTurn = mat3(m[0] + cross(lean, m[0]), m[1] + cross(lean, m[1]), m[2] + cross(lean, m[2]));
  gLoose = max(0.4 * settle, smoothstep(0.0, 0.06, gFlown));
}
`

export const QUAD_VERT = /* glsl */ `
precision highp float;
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`

/**
 * The shards' shadows on what is behind them: soft (softer the further the glass is from it), and
 * streaked, because each rib gathers the light that falls on it into a bright line. Multiplied
 * into a small target, where one half means no shadow.
 */
export const SHADOW_VERT = /* glsl */ `
${MOTION}
uniform vec2 uCast;       // how far a shadow slides per unit of height
uniform float uGap;       // glass to photograph
uniform float uRibWidth;  // world
uniform float uShadows;   // 1 .. 0 as the last of the glass leaves
in vec4 aNear;
out vec4 vNear;
out float vRib;
flat out vec2 vSoft;      // penumbra (world), strength
void main() {
  place();
  float kind = aPiece.y;
  float h = max(0.0, gAt.z);
  vNear = kind < 1.5 ? aNear : vec4(9.0);
  vRib = (position.x + 0.5 * uAspect) / uRibWidth;
  float gone = smoothstep(0.0, 0.05, gFlown);
  vSoft = vec2(0.003 + 0.07 * h, gone * uShadows * 0.34 / (1.0 + 2.6 * h) * (kind > 2.5 ? 0.6 : 1.0));
  vec2 s = gAt.xy + uCast * (h + uGap * gone);
  bool wall = kind > 1.5 && kind < 2.5;
  gl_Position = wall || vSoft.y <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(s.x / (0.5 * uAspect), s.y * 2.0, 0.0, 1.0);
}`

export const SHADOW_FRAG = /* glsl */ `
precision highp float;
in vec4 vNear;
in float vRib;
flat in vec2 vSoft;
out vec4 o;
void main() {
  float d = min(min(vNear.x, vNear.y), min(vNear.z, vNear.w));
  float a = vSoft.y * smoothstep(0.0, vSoft.x, d);
  float lens = 1.0 - abs(fract(vRib) - 0.5) * 2.0; // 1 on the crest
  o = vec4(vec3(0.5 - 0.5 * a * (1.0 - 1.15 * lens * lens * lens)), 1.0);
}`

/** What is behind the glass: the page's ground and type, the photograph over it, the shadows on both. */
const SCENE = /* glsl */ `
precision highp float;
#define texture2D texture
${GLASS_GLSL}
uniform sampler2D uShade;  // the shadows
uniform sampler2D uPage;   // the page's type (coverage)
uniform vec3 uGround;
uniform vec3 uInk;
uniform vec2 uPageFade;    // its opacity, scale
uniform float uPhoto;      // 1 the photograph .. 0 the page
uniform float uZoom;

/** Light left after the shadows, 1 where there are none. */
float shadeAt(vec2 uv) { return 2.0 * texture(uShade, uv).r; }

/** rgb: the photograph, a: how much of it is left (its lights go over to the page first). */
vec4 photo(vec2 uv) {
  vec3 c = tex(coverUv((uv - 0.5) / uZoom + 0.5));
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  return vec4(c, uPhoto >= 1.0 ? 1.0 : smoothstep(0.0, 0.55, uPhoto * 1.55 - 0.55 * lum));
}
`

/** The shadows, softened: a tent over the coarse target they were drawn into. */
export const SOFT_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uCast0;
uniform vec2 uShadeSize;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uShadeSize, k = 1.5 / uShadeSize;
  o = vec4(vec3(0.25 * (texture(uCast0, uv + k * vec2(1.0, 0.4)).r + texture(uCast0, uv + k * vec2(-0.4, 1.0)).r
    + texture(uCast0, uv + k * vec2(-1.0, -0.4)).r + texture(uCast0, uv + k * vec2(0.4, -1.0)).r)), 1.0);
}`

/** The scene at half the canvas's size, for the glass to look at. */
export const BEHIND_FRAG = /* glsl */ `
${SCENE}
uniform vec2 uHalf; // its size
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uHalf;
  float type = texture(uPage, (uv - 0.5) / uPageFade.y + 0.5).r * uPageFade.x;
  vec4 p = photo(uv);
  o = vec4(mix(mix(uGround, uInk, type), p.rgb, p.a) * shadeAt(uv), 1.0);
}`

/**
 * The scene through the frosting: the very blur of the cover's glass (glass.ts), whose taps do not
 * depend on the ribs, so it can be done once here, small, instead of nine times over in every
 * pixel of every shard. Mipmapped: glass further from the photograph blurs it more.
 */
export const FROST_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uBehind;
uniform vec2 uRes;
uniform float uScale;
uniform vec2 uQuarter; // its size
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uQuarter, k = 7.0 * uScale / uRes;
  vec3 c = texture(uBehind, uv).rgb * 0.20;
  c += (texture(uBehind, uv + vec2(0.0, 1.0) * k).rgb + texture(uBehind, uv - vec2(0.0, 1.0) * k).rgb) * 0.13;
  c += (texture(uBehind, uv + vec2(0.0, 2.2) * k).rgb + texture(uBehind, uv - vec2(0.0, 2.2) * k).rgb) * 0.09;
  c += (texture(uBehind, uv + vec2(0.8, 0.6) * k).rgb + texture(uBehind, uv - vec2(0.8, 0.6) * k).rgb) * 0.09;
  c += (texture(uBehind, uv + vec2(0.8, -0.6) * k).rgb + texture(uBehind, uv - vec2(0.8, -0.6) * k).rgb) * 0.09;
  o = vec4(c, 1.0);
}`

/** What near shards see behind them starts as the frosted scene; the far shards are drawn over it. */
export const COPY_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uFrost;
uniform vec2 uQuarter;
out vec4 o;
void main() { o = vec4(texture(uFrost, gl_FragCoord.xy / uQuarter).rgb, 1.0); }`

/** The scene, sharp, where there is no glass. The page itself is the document under the canvas. */
export const PLAIN_FRAG = /* glsl */ `
${SCENE}
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 p = photo(uv);
  float shade = shadeAt(uv);
  // Over the photograph a shadow darkens it; over the page it is a little black.
  float dark = clamp(1.0 - shade, 0.0, 1.0) * (1.0 - p.a);
  o = vec4(p.rgb * shade * p.a, p.a + dark);
}`

/** The glass's own colour, and the light its frosting catches. */
const TINT = /* glsl */ `
const vec3 IRON = vec3(0.80, 0.90, 0.86); // iron in the glass: a trace of green where light has far to go
const vec3 KEY = vec3(-0.45, 0.5, 0.74);
`

export const GLASS_VERT = /* glsl */ `
${MOTION}
${TINT}
uniform vec2 uRes;
uniform float uCam;       // camera distance
uniform float uLens;      // 1 / tan(fov / 2)
uniform float uDpr;
uniform float uFirstNear; // the first row of the near shards
in vec4 aNear;
in vec4 aWhen;
in vec4 aLean;
in vec4 aBare;
out vec3 vRest;
out vec3 vAt;
out vec4 vNear;
out vec4 vView;        // how much more it bends, how much blurrier the view through it, milk, light on the milk
out vec3 vTint;
out vec2 vLens;        // out of focus (CSS px), fading as it passes the camera
flat out vec4 vWhen;
flat out vec4 vLean;
flat out vec4 vBare;
flat out vec3 vX;      // the shard's own axes: across the ribs, and out of the face
flat out vec3 vZ;
flat out vec3 vN;      // this wall's or facet's normal
flat out vec4 vState;  // kind, loose, seed, near
void main() {
  place();
  float kind = aPiece.y;
  // A crack that has not opened yet is thinner than a pixel, and would let the photograph through as
  // a row of dots. So until its fracture face is laid bare, that face leans out behind the piece next
  // door by a pixel or two and closes it.
  if (kind > 1.5 && kind < 2.5 && uT <= aBare.x) {
    kind = -1.0;
    gAt += gTurn * normal * aNear.x * 2.0 / uRes.y;
  }
  vRest = position;
  vAt = gAt;
  vNear = aNear;
  vWhen = aWhen;
  vLean = aLean;
  vBare = aBare;
  vX = gTurn[0];
  vZ = gTurn[2];
  vN = gTurn * normal;
  vState = vec4(kind, gLoose, gSeed, aPiece.x >= uFirstNear && gFlown > 0.0 ? 1.0 : 0.0);
  float w = uCam - gAt.z;
  // The camera is focused on the pane; what comes close to it goes soft, and is gone as it passes.
  float blur = min(26.0, 15.0 * max(0.0, uCam / max(w, 0.05) - 1.45));
  vLens = vec2(blur, smoothstep(0.22, 0.62, w));
  // The further from the photograph, the more a shard bends it and the more its frosting blurs it.
  float away = smoothstep(0.0, 1.0, gAt.z), extra = 9.0 * away + 0.6 * blur * uDpr;
  float c = dot(vZ, normalize(vec3(0.0, 0.0, uCam) - gAt)), slant = abs(c);
  vView = vec4(1.0 + 1.6 * away, 0.5 * log2(1.0 + 0.1 * extra * extra), 0.16 + 0.14 * gLoose * (1.0 - slant),
    1.0 + 0.7 * gLoose * (dot(c < 0.0 ? -vZ : vZ, KEY) - KEY.z));
  // Longer through the glass at a slant: a little less light, a trace of green.
  vTint = mix(vec3(1.0), pow(IRON, vec3(min(2.0, 1.0 / max(slant, 0.3) - 1.0) * 0.45)) * (0.84 + 0.16 * slant), gLoose);
  gl_Position = vec4(gAt.x * uLens / uAspect, gAt.y * uLens, w * 1.142857 - 0.428571, w); // 0.2 to 3 away
  if (kind < 0.0) gl_Position.z += 5e-3 * w; // well behind the piece it hides behind
  // Chips only exist once the glass around them has gone.
  bool hidden = kind > 2.5 && gFlown <= 0.0;
#ifdef AMONG
  hidden = hidden || gFlown <= 0.0; // what still stands is nobody's background
#endif
  if (hidden || w < 0.1) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

/**
 * The glass. With AMONG defined it is the plainer, small version that near shards see behind them:
 * what they bend is the photograph with the far shards already in it.
 */
export const GLASS_FRAG = /* glsl */ `
precision highp float;
uniform float uScale;      // the drawing's size against the cover canvas's (1 unless the machine is slow)
#define texture2D texture
#define FROST (7.0 * uScale)
${GLASS_GLSL}
${TINT}
uniform sampler2D uBehind; // the scene
uniform sampler2D uFrost;  // the scene through the frosting
uniform sampler2D uAmong;  // the same with the far shards in it
uniform sampler2D uName;   // the name, set on the glass (coverage)
uniform vec3 uNameInk;
uniform float uNameOn;
uniform float uT;
uniform float uReach;
uniform float uAspect;
uniform float uCam;
uniform float uDpr;
uniform float uThick;
uniform vec2 uQuarter;
uniform vec2 uImpact;
uniform vec2 uLight;       // the lights lean a little toward the pointer
in vec3 vRest;
in vec3 vAt;
in vec4 vNear;
in vec4 vView;
in vec3 vTint;
in vec2 vLens;
flat in vec4 vWhen;
flat in vec4 vLean;
flat in vec4 vBare;
flat in vec3 vX;
flat in vec3 vZ;
flat in vec3 vN;
flat in vec4 vState;
out vec4 o;

const vec3 MILK = vec3(0.93, 0.93, 0.92);

float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * (1.0 - smoothstep(b - s, b + s, x)); }

/** The studio the glass reflects: a window to the left, strip lights to the sides, black flags between. */
vec3 studio(vec3 r) {
  float az = atan(r.x, r.z) - uLight.x; // 0 toward the viewer
  float el = r.y - uLight.y;
  vec3 c = mix(vec3(0.14, 0.15, 0.16), vec3(0.82, 0.85, 0.88), smoothstep(-0.6, 0.95, r.y));
  c *= 1.0 - 0.88 * band(abs(az), 1.05, 1.6, 0.08);
  float window = band(az, -0.98, -0.44, 0.04) * band(el, -0.15, 0.7, 0.06);
  float strip = band(az, 0.70, 0.84, 0.03) * band(el, -0.8, 0.9, 0.1);
  float rim = band(abs(az), 1.95, 2.35, 0.06) * band(el, -0.7, 0.9, 0.1);
  return c + vec3(1.0, 0.985, 0.955) * (7.0 * window + 6.0 * rim) + vec3(0.93, 0.97, 1.0) * 13.0 * strip;
}

float fresnel(float c) { float x = 1.0 - clamp(c, 0.0, 1.0), y = x * x; return 0.043 + 0.957 * y * y * x; }

float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

/** The scene through frosted glass; each whole level blurs it twice as far (0: the cover's own frosting). */
vec3 behind(vec2 px, float level) {
#ifndef AMONG
  if (vState.w > 0.5) return textureLod(uAmong, px / uRes, level + 1.0).rgb;
#endif
  return textureLod(uFrost, px / uRes, level).rgb;
}

/** A crack seen edge-on: light on dark, dark on light. */
vec3 hairOn(vec3 c) { return mix(vec3(0.86, 0.9, 0.89), vec3(0.42, 0.47, 0.46), smoothstep(0.35, 0.8, dot(c, vec3(0.299, 0.587, 0.114)))); }

/** Light added without ever burning past white. */
vec3 shine(vec3 c, vec3 l) { return 1.0 - (1.0 - min(c, 1.0)) * exp(-l * 1.1); }

void main() {
  float kind = vState.x, loose = vState.y, seed = vState.z, blur = vLens.x, alpha = vLens.y;
  if (alpha <= 0.0) discard;
  vec3 v = normalize(vec3(0.0, 0.0, uCam) - vAt);
#ifdef AMONG
  vec2 here = gl_FragCoord.xy * uRes / uQuarter;
  float hairline = uDpr * uQuarter.x / uRes.x; // one CSS px, in this target's own
#else
  vec2 here = gl_FragCoord.xy;
  float hairline = uDpr;
#endif
  float unit = uRes.y; // device px per world unit
  float facing = dot(vZ, v) < 0.0 ? -1.0 : 1.0; // which side of the shard is seen

  // What closes a crack between two pieces that still stand.
  if (kind < -0.5) {
    vec3 c = behind(here, 0.0);
    o = vec4(mix(c, hairOn(c), 0.6), 1.0) * (1.0 - smoothstep(0.5, 1.0, vNear.x));
    return;
  }

  // Loose chips: facets, each one a flash or a shadow.
  if (kind > 2.5) {
    vec3 n = dot(vN, v) < 0.0 ? -vN : vN;
    vec3 r = reflect(-v, n);
    float f = fresnel(dot(n, v));
    vec3 c = behind(here - n.xy * 0.12 * unit, 1.0) * mix(vec3(1.0), IRON, 0.8);
    float edge = min(vNear.x, min(vNear.y, vNear.z)) / max(fwidth(vNear.x) + fwidth(vNear.y), 1e-5);
    c = mix(c, vec3(1.0), 0.3 * (1.0 - smoothstep(0.0, 1.2, edge)));
    c = shine(c * (0.92 - f), studio(r) * (f * 2.0 + 0.05));
    alpha *= 1.0 - smoothstep(6.0, 22.0, blur);
    o = vec4(c * alpha, alpha);
    return;
  }

  // Fracture faces: smooth, slightly shell-shaped, and lit from inside. Long streaks run with the
  // edge, bright where the face finds a light and dark green where it does not.
  if (kind > 1.5) {
    float deep = vNear.x, along = vNear.y;
    float shell = noise2(vec2(along * 11.0 + seed * 57.0, deep * 1.3 + seed * 13.0)) - 0.5;
    float hackle = (noise2(vec2(along * 210.0, deep * 2.0 + seed * 9.0)) - 0.5) * smoothstep(0.35, 1.0, deep);
    vec3 n = normalize(vN + vZ * (1.1 * shell + 0.8 * (deep - 0.5) + 0.22 * hackle));
    if (dot(n, v) < 0.0) n = reflect(n, v);
    float f = fresnel(dot(n, v));
    float streak = noise2(vec2(along * 5.0 + seed * 31.0, deep * 4.2 + shell * 2.0));
    vec3 c = behind(here - n.xy * 0.3 * unit, 2.0) * mix(IRON * IRON * IRON * 0.5, IRON * 1.05, smoothstep(0.30, 0.72, streak + 0.22 * shell));
    // The two arrises, as far as the face is wide enough on screen to show them apart.
    float w = max(fwidth(deep), 1e-4);
    float lines = max(1.0 - smoothstep(0.0, 1.3, deep / w), 0.7 - 0.7 * smoothstep(0.0, 1.3, (1.0 - deep) / w));
    lines = mix(lines, 0.35, smoothstep(0.12, 0.35, w));
    c = shine(c * (1.0 - f), studio(reflect(-v, n)) * (f * 1.6 + 0.02) + 0.55 * lines);
    // (A face seen so nearly edge-on that it is under a pixel wide would only be a dotted line.)
    alpha *= (1.0 - smoothstep(0.8, 5.0, blur)) * (1.0 - smoothstep(0.6, 1.4, w)) * min(1.0, (facing > 0.0 ? 1.0 - deep : deep) / w);
    if (alpha <= 0.004) discard;
    o = vec4(c * alpha, alpha);
    return;
  }

  // A face. Where on the pane this bit of glass was, and where in its rib.
  vec2 rest = vec2(vRest.x / uAspect + 0.5, vRest.y + 0.5) * uRes;
  float at = rest.x / uFlute;
  float ribs = fwidth(at);
  float lens = fract(at) - 0.5;
  float coarse = 1.0 - smoothstep(0.35, 0.8, ribs); // ribs too fine to draw blend together
  vec3 c;

  if (loose <= 0.0) c = glassColor(here); // whole: exactly the cover's glass
  else {
    float seam = (0.5 - abs(lens)) / max(ribs, 1e-5); // device px to the groove
    lens *= coarse;
    // Bent by the rib, across it, and by the tilt of the whole shard.
    float shift = (lens * 2.4 + sin(floor(at) * 1.7 + uTime * 0.25) * 0.15 * coarse) * uFlute;
    vec2 bend = vX.xy * shift * vView.x;
    vec2 tilt = -vZ.xy / (abs(vZ.z) + 0.4) * 0.2 * unit * vView.x;
    vec2 px = here + bend + tilt;
    float grain = hash(here + fract(uTime) * 61.0) - 0.5;
#ifdef AMONG
    c = behind(px, vView.y);
#else
    // Blur between two levels is one or the other, pixel by pixel: it goes with the grain.
    float level = vView.y + grain;
    // Blue bends more than red: once a shard is loose, each colour has a look of its own.
    if (loose < 0.45) {
      c = behind(px, level);
      // The cover's frosting lets a little of the sharp picture by in red and in blue, which gives
      // its edges a fringe: that goes as the piece settles, not all at once.
      float fringe = 0.5 * (1.0 - smoothstep(0.0, 0.4, loose));
      if (fringe > 0.0) {
        vec2 ca = vec2(abs(lens) * 5.0 * max(1.0, uRes.y * uImg.x / (uImg.y * uRes.x)), 0.0);
        c.r = mix(c.r, textureLod(uBehind, (px + ca) / uRes, 0.0).r, fringe);
        c.b = mix(c.b, textureLod(uBehind, (px - ca) / uRes, 0.0).b, fringe);
      }
    } else {
      vec2 split = (bend + tilt) * 0.045 * smoothstep(0.4, 1.0, loose) * coarse;
      c = vec3(behind(px - split, level).r, behind(px, level).g, behind(px + split, level).b);
    }
#endif
    // The reeds' own light and shade, and the milk of the frosting, as on the cover; the frosting
    // catches the key light as the shard turns.
    float crest = 1.0 - abs(lens) * 2.0;
    crest *= crest * crest;
    c += (crest * crest * 0.05 - smoothstep(0.42, 0.5, abs(lens)) * 0.07) * coarse;
    c = mix(c, MILK * vView.w, vView.z) * vTint;
#ifndef AMONG
    // Where two ribs meet: a fine dark line, which also smooths the jump from one to the next.
    c *= 1.0 - 0.28 * (1.0 - smoothstep(0.3, 1.5, seam)) * coarse * loose;
    c += grain * 0.045;
#endif
  }

  // The name is on the glass, and goes with it.
  if (uNameOn > 0.0) {
    float ink = textureLod(uName, rest / uRes, log2(max(1.0, ribs * uFlute + 0.05 * blur * uDpr))).r;
    c = mix(c, abs(uNameInk - c), ink * uNameOn);
  }

  if (loose > 0.0) {
    // The studio in the ribs: each is a small curved mirror, so a light is a line down it that
    // races across as the shard turns.
    vec3 n = normalize(vZ * facing + vX * lens * (facing > 0.0 ? 0.74 : 0.3));
    float f = fresnel(dot(n, v));
    c = shine(c * (1.0 - f * loose), studio(reflect(-v, n)) * f * 1.5 * loose);
  }

  // Cracks: what the edges of this bit of rib look like once they have opened.
  vec4 gx = dFdx(vNear), gy = dFdy(vNear);
  vec4 edge = vNear / max(sqrt(gx * gx + gy * gy), vec4(1e-6)); // device px to each of the four
  float reach = max(uThick * unit, 9.0 * uDpr) + uDpr, soft = max(1.1, blur * 1.7 * hairline);
  if (min(min(edge.x, edge.y), min(edge.z, edge.w)) < max(reach, soft)) {
    vec4 age = vec4(uT - 0.015 - 0.115 * pow(length(vRest.xy - uImpact) / uReach, 0.8)) - vWhen;
    edge = mix(vec4(1e4), edge, step(0.0, age));
    float d = min(min(edge.x, edge.y), min(edge.z, edge.w));
    if (d < 1e3) {
      int i = d == edge.x ? 0 : d == edge.y ? 1 : d == edge.z ? 2 : 3;
      float on = smoothstep(0.0, 0.006, age[i]);
      float hair = on * clamp(1.1 - d / hairline, 0.0, 1.0); // (the two sides of a crack add up to an even line)
      vec3 hairC = hairOn(c);
#ifdef AMONG
      c = mix(c, hairC, hair * 0.8);
#else
      // The fracture face behind the edge leans one way, then the other, along the crack (the same
      // on both sides of it), so it shows as a sliver now under this shard, now under its neighbour:
      // a mirror for whatever is off to that side.
      float q = abs(vLean[i]) * 91.0;
      float lean = max(0.0, sign(vLean[i]) * (noise2(vRest.xy * 8.0 + q) * 2.0 - 1.0)) * uThick * unit;
      float face = on * (1.0 - smoothstep(lean - 0.7 * uDpr, lean + 0.4 * uDpr, d)) * smoothstep(0.2 * uDpr, 1.4 * uDpr, lean);
      if (face > 0.0) {
        vec3 vY = cross(vZ, vX), e = i == 0 ? -vX : i == 1 ? vX : i == 2 ? -vY : vY;
        float tilted = noise2(vRest.xy * 17.0 + q * 3.0);
        vec3 lit = studio(reflect(-v, normalize(-e + vZ * (0.25 + 0.75 * tilted))));
        vec3 side = mix(behind(here + e.xy * 0.42 * unit, 2.0), vec3(0.82), 0.38) * mix(IRON * IRON, vec3(1.0), tilted);
        c = mix(c, shine(side * (0.55 + 0.45 * tilted), lit * 0.14), face * 0.9);
      }
      // The edge itself: a hair, light on dark and dark on light.
      c = mix(c, hairC, hair * 0.6);
      // A flash as the crack runs by.
      float tip = exp(-age[i] / 0.010) * on;
      c = shine(c, vec3(tip * (1.8 * hair + 0.5 * exp(-d / (3.0 * uDpr)))));
#endif
      // Against the open, the outline: smooth, or out of focus. (Where the fracture face beyond the
      // edge shows, the glass goes on round the corner, and the outline is that face's.)
      vec2 g = vec2(gx[i], gy[i]);
      float beyond = facing * uThick * unit * ${D.toFixed(7)} / (uCam - vAt.z) * dot(vZ.xy - vZ.z * v.xy / v.z, g) / max(length(g), 1e-9); // its width, px
      float corner = smoothstep(0.8, 2.0, beyond) * (1.0 - smoothstep(0.8, 5.0, blur));
      alpha *= mix(1.0, smoothstep(0.0, soft, d), step(vBare[i], uT) * (1.0 - corner));
    }
  }
#ifndef AMONG
  // Crushed white where it was struck.
  float dist = length(vRest.xy - uImpact);
  if (dist < 0.05) c = mix(c, vec3(0.94), 0.8 * smoothstep(0.030, 0.004, dist + 0.016 * noise2(vRest.xy * 260.0)) * smoothstep(0.012, 0.03, uT));
#endif

  if (alpha <= 0.004) discard;
  o = vec4(c * alpha, alpha);
}`
