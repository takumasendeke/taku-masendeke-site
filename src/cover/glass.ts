/**
 * The cover's fluted frosted glass, shared by both renderers that draw it:
 *  - `FrostedPortrait` (raw WebGL1, the cover at rest), and
 *  - the shatter (`src/cover/scene.ts`, Three.js), which draws the pane this way for as long as it
 *    is whole, and breaks it along these very ribs.
 * Both call `glassColor(px)` with the same uniforms for the same device pixel, so the swap from
 * one canvas to the other on the first scroll frame is pixel-identical (only the grain, which
 * changes every frame anyway, differs).
 *
 * `GlassState` is the hand-off: FrostedPortrait writes its per-frame values into it (pointer
 * circle, sizes); the shatter reads them (its lights lean toward the pointer too); the cover stage
 * writes `frost` (closes the circle as the visitor scrolls) and `hold` (the breaking glass is on its
 * own canvas, so the portrait's need not draw).
 */

export const GLASS_GLSL = /* glsl */ `
#ifndef FROST
#define FROST 7.0        // the frosting's blur, device px
#endif
uniform sampler2D uTex;
uniform vec2  uRes;      // canvas size, device px
uniform vec2  uImg;      // image size, px
uniform vec2  uMouse;    // circle centre, device px (origin bottom-left)
uniform float uRadius;   // clear circle radius, device px
uniform float uSoft;     // edge softness, device px
uniform float uOpen;     // 0 = circle closed (glass everywhere) .. 1 = open
uniform float uFlute;    // flute width, device px
uniform float uTime;
uniform vec2  uFocus;    // image point to keep in view (0..1, origin bottom-left)
uniform vec2  uAnchor;   // where on screen that point sits (0..1, origin bottom-left)

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// object-fit: cover, positioned so uFocus lands on uAnchor without exposing an edge
vec2 coverUv(vec2 uv) {
  float s = max(uRes.x / uImg.x, uRes.y / uImg.y);
  vec2 size = uImg * s;
  vec2 off = clamp(uRes * uAnchor - uFocus * size, uRes - size, vec2(0.0));
  return (uv * uRes - off) / size;
}

vec3 tex(vec2 uv) { return texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb; }

vec3 glassColor(vec2 px) {
  // Clear window: a soft circle, 0 inside it, 1 out in the glass. As the circle closes it
  // also clouds over, so a closed circle leaves no clear spot behind.
  float sd = length(px - uMouse) - uRadius;
  float glass = mix(1.0, smoothstep(-uSoft, uSoft, sd), min(1.0, uOpen * 1.6));

  // Each flute is a vertical cylinder lens: it compresses and shifts the image
  // across its width, so neighbouring flutes repeat offset slices of the portrait.
  float f = fract(px.x / uFlute);
  float lens = f - 0.5;
  float col = floor(px.x / uFlute);
  float shift = lens * uFlute * 2.4 + sin(col * 1.7 + uTime * 0.25) * uFlute * 0.15;
  vec2 disp = vec2(shift, 0.0) * glass;

  // Frost: small blur along the flute, wider vertically (sandblasted look).
  float blur = FROST * glass;
  vec2 uv0 = coverUv((px + disp) / uRes);
  vec2 k = blur / (uImg * max(uRes.x / uImg.x, uRes.y / uImg.y));
  vec3 c = vec3(0.0);
  c += tex(uv0) * 0.20;
  c += tex(uv0 + vec2(0.0,  1.0) * k) * 0.13;
  c += tex(uv0 + vec2(0.0, -1.0) * k) * 0.13;
  c += tex(uv0 + vec2(0.0,  2.2) * k) * 0.09;
  c += tex(uv0 + vec2(0.0, -2.2) * k) * 0.09;
  c += tex(uv0 + vec2( 0.8, 0.6) * k) * 0.09;
  c += tex(uv0 + vec2(-0.8,-0.6) * k) * 0.09;
  c += tex(uv0 + vec2( 0.8,-0.6) * k) * 0.09;
  c += tex(uv0 + vec2(-0.8, 0.6) * k) * 0.09;

  // Slight chromatic split at the flute edges.
  float ca = abs(lens) * 2.0 * glass * 2.5 / uRes.x;
  c.r = mix(c.r, tex(uv0 + vec2(ca, 0.0)).r, 0.5 * glass);
  c.b = mix(c.b, tex(uv0 - vec2(ca, 0.0)).b, 0.5 * glass);

  // Reed lighting: bright crest, soft shadowed groove.
  float crest = pow(1.0 - abs(lens) * 2.0, 6.0);
  float groove = smoothstep(0.42, 0.5, abs(lens));
  c += crest * 0.05 * glass;
  c -= groove * 0.07 * glass;

  // Milky frost + fine grain.
  c = mix(c, vec3(0.93, 0.93, 0.92), 0.16 * glass);
  c += (hash(px + fract(uTime) * 61.0) - 0.5) * 0.045 * glass;
  return c;
}
`

/** In the photo (0..1 from the top-left): the eyes, kept in frame on every screen shape. */
export const EYES = { x: 0.497, y: 0.43 }
/** Where the eyes sit on screen (0..1 from the top). The shatter's cracks start there. */
export const eyeLine = (wide: boolean) => (wide ? 0.46 : 0.42)

export type GlassState = {
  /** performance.now() origin of uTime, shared so both renderers shimmer in step. */
  t0: number
  /** Canvas size in device px and the device-pixel ratio used for it. */
  W: number
  H: number
  dpr: number
  /** Image size (px), 0 until the portrait has loaded. */
  imgW: number
  imgH: number
  mouse: [number, number]
  radius: number
  soft: number
  open: number
  flute: number
  focus: [number, number]
  anchor: [number, number]
  /** Written by the stage: 0 → 1 closes the circle as the visitor scrolls into the transition. */
  frost: number
  /** Written by the stage: true while the other canvas shows the glass, so the portrait's may skip drawing. */
  hold: boolean
}

export const createGlassState = (): GlassState => ({
  t0: performance.now(),
  W: 1,
  H: 1,
  dpr: 1,
  imgW: 0,
  imgH: 0,
  mouse: [0, 0],
  radius: 0,
  soft: 1,
  open: 0,
  flute: 26,
  focus: [0.5, 0.5],
  anchor: [0.5, 0.5],
  frost: 0,
  hold: false,
})
