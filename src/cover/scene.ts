import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  FrontSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
  type WebGLCubeRenderTarget,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { reportBroken } from '../lib/media'
import { eyeLine, GLASS_GLSL, type GlassState } from './glass'
import { buildShards } from './shards'

/**
 * CoverShatter: the cover glass as shards of real optical glass, for the scroll transition from
 * the cover to the intro.
 *
 * The camera sees the pane (z = 0, one unit tall) edge to edge. Each frame the cover's fluted
 * frosted glass (`GLASS_GLSL`, fed by the cover's own per-frame values in `GlassState`) is drawn
 * into a render target at device resolution: the pane. The shards are a MeshPhysicalMaterial
 * (transmission 1, crown-glass IOR 1.52, faint emerald attenuation, dispersion, a prefiltered
 * studio environment for reflections) whose transmitted light is that pane, read through the
 * glass: the refracted ray crosses the shard's thickness and picks up the pane where it leaves,
 * at the place that point held at rest. The picture is in the glass, so it travels with its
 * shard; refraction bends it at the edges, where the thickness map deepens and the faces roll
 * over into a micro-chamfer.
 *
 * At rest a shard shows the pane exactly as the cover drew it (the same pixels, so the swap from
 * the cover canvas to this one is invisible); the glass's own light (Fresnel reflections of the
 * studio, refraction, tint, dispersion) comes in as the shard works loose (`vLooseFade.x`).
 *
 * Everything that moves is a pure function of the scroll progress p (no simulation), so
 * scrolling back reassembles the pane exactly:
 *   0.00–0.18  hairline cracks spread from the eyes; shards settle a hair out of the pane
 *   0.18–0.88  shards come loose with a radial stagger, tumble, and accelerate toward and
 *              past the camera (+z), fading out as they reach it
 * Two passes a frame (pane, shards), one draw call each; nothing is allocated per frame.
 */

const FOV = 30
/** Camera distance at which a one-unit-tall pane fills the view. */
const D = 0.5 / Math.tan(((FOV / 2) * Math.PI) / 180)
/** Shard thickness (world units; the screen is one unit tall). */
const THICKNESS = 0.003

const PANE_VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// Exactly the cover canvas's arithmetic (FrostedPortrait): the glass at each pixel centre,
// gl_FragCoord, which both rasterisers give exactly, so the pixels match it bit for bit.
const PANE_FRAG = /* glsl */ `
${GLASS_GLSL}
void main() {
  gl_FragColor = vec4(glassColor(gl_FragCoord.xy), 1.0);
}`

const VERT_HEAD = /* glsl */ `
uniform float uP;
uniform float uD;
uniform float uCrack;
attribute vec2 aRest;
attribute vec2 aFace;
attribute vec3 aOut;
attribute vec3 aPivot;
attribute vec4 aShard;
attribute vec4 aAxis;
attribute vec3 aDrift;
varying vec4 vRestFace;  // xy: where this point sat on the pane (0..1), z: distance to the outline (world), w: 0 front · 1 back · 2 side
varying vec3 vOutV;      // outward normal of that outline, view space
varying vec4 vTurn;      // xyz: tumble axis, w: angle
varying vec3 vPivot0;    // pivot at rest (world)
varying vec3 vPivot1;    // pivot now (world)
varying vec2 vLooseFade; // x: 0 at rest → 1 flying, y: 1 → 0 dissolving near the camera

vec3 turn(vec3 v, vec3 k, float a) { // Rodrigues
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

void main() {`

const VERT_MOTION = /* glsl */ `
  // Crack: once the front has passed a shard, it settles a hair out of the pane.
  float ct = clamp((uCrack - aShard.x) / 0.12, 0.0, 1.0);
  // Shatter: radial stagger (the middle first, the edges last, all gone by 0.88), then an
  // accelerating flight toward and past the camera.
  float delay = 0.18 + 0.5 * aShard.y + 0.05 * aShard.z;
  float q = clamp((uP - delay) / 0.15, 0.0, 1.0);
  float ang = (aShard.w - 0.5) * 0.05 * ct + aAxis.w * pow(q, 1.3);
  vec3 sep = vec3(aDrift.xy * (0.0015 + 0.0025 * aShard.z), (aShard.w - 0.5) * 0.012) * ct;
  vec3 fly = vec3(aDrift.xy * aDrift.z * pow(q, 1.6), (uD + 0.45) * pow(q, 2.2));
  vec3 objectNormal = turn(normal, aAxis.xyz, ang);
`

const VERT_PLACE = /* glsl */ `
  vec3 transformed = aPivot + turn(position, aAxis.xyz, ang) + sep + fly;
  vRestFace = vec4(aRest, aFace);
  vOutV = normalize(normalMatrix * turn(aOut, aAxis.xyz, ang));
  vTurn = vec4(aAxis.xyz, ang);
  vPivot0 = aPivot;
  vPivot1 = aPivot + sep + fly;
  vLooseFade = vec2(max(0.3 * ct, smoothstep(0.0, 0.2, q)), 1.0 - smoothstep(uD - 0.8, uD - 0.2, aPivot.z + fly.z));
`

// Replaces three's transmission_pars_fragment: the same uniforms, the pane as the light behind.
const FRAG_GLASS = /* glsl */ `
#ifdef USE_TRANSMISSION
  uniform float transmission;
  uniform float thickness;
  uniform float attenuationDistance;
  uniform vec3 attenuationColor;
  varying vec3 vWorldPosition;
#endif

uniform sampler2D uGlass;  // the pane this frame, device resolution (sRGB values, as the cover shows them)
uniform vec2  uRes;        // device px
uniform vec2  uOrigin;     // crack origin (world)
uniform float uCrack;      // crack front radius (world)
uniform float uAspect;
uniform float uDpr;
uniform float uBevel;      // micro-chamfer width (world)
uniform float uRim;        // fracture rim, where the thickness map deepens (world)
uniform float uEdgeThick;  // extra optical depth through the rim (world)
uniform float uSideThick;  // optical depth through a side wall: the width of the edge (world)
uniform float uMicro;      // micro-roughness along the seams
varying vec4 vRestFace;
varying vec3 vOutV;
varying vec4 vTurn;
varying vec3 vPivot0;
varying vec3 vPivot1;
varying vec2 vLooseFade;

float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// A point of the shard now (world) → the device pixel it covered at rest.
vec2 restPx(vec3 x) {
  vec3 v = x - vPivot1;
  vec3 k = vTurn.xyz;
  float c = cos(vTurn.w), s = -sin(vTurn.w); // undo the tumble
  vec3 r = vPivot0 + v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  return vec2(r.x / uAspect + 0.5, r.y + 0.5) * uRes;
}

// Mip level of the pane under this fragment: 0 at rest (one pane pixel per screen pixel),
// higher where a tilted shard squeezes the flutes into fewer pixels (no moiré). Set at the top
// of main, where derivatives are defined.
float paneLod = 0.0;
vec3 pane(vec2 px) { return textureLod(uGlass, px / uRes, paneLod).rgb; }

// Hairline cracks along the shard outlines, inside the spreading front (sRGB, at rest).
vec3 crackInk(vec3 c) {
  vec2 w = vec2((vRestFace.x - 0.5) * uAspect, vRestFace.y - 0.5) - uOrigin;
  float a = atan(w.y, w.x);
  float reach = uCrack * (1.0 + 0.14 * sin(a * 5.0 + 1.7) * sin(a * 3.0 - 0.4));
  float cracked = smoothstep(0.0, 0.025, reach - length(w));
  if (cracked <= 0.0) return c;
  float px = vRestFace.z * uRes.y; // distance to the outline, device px
  // A hair of chromatic split across the line, along one fixed screen direction.
  float k = dot(normalize(vOutV.xy + 1e-6), vec2(0.8, 0.6)) * 0.35 * uDpr;
  vec3 line = 1.0 - smoothstep(vec3(0.3 * uDpr), vec3(0.95 * uDpr), vec3(px - k, px, px + k));
  float halo = 1.0 - smoothstep(0.95 * uDpr, 3.2 * uDpr, px);
  // A bright fracture face on dark glass, a dark one on light glass, with a faint shadow beside it.
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 ink = mix(vec3(0.99, 0.99, 0.98), c * 0.5, smoothstep(0.55, 0.85, lum));
  c *= 1.0 - 0.1 * (halo - line.g) * cracked;
  return mix(c, ink, line * 0.85 * cracked);
}

#ifdef USE_TRANSMISSION
  // Beer–Lambert: what is left of the light after d of glass.
  vec3 volumeAttenuation(const in float d, const in vec3 color, const in float dist) {
    if (isinf(dist)) return vec3(1.0);
    return exp(log(color) * (d / dist));
  }

  // Light through the glass: refract at the surface, cross th of glass, and read the pane where
  // the ray leaves, at the place that point held at rest. Linear colour.
  vec3 through(vec3 n, vec3 v, float ior, float th) {
    vec3 ray = refract(-v, n, 1.0 / ior);
    return sRGBTransferEOTF(vec4(pane(restPx(vWorldPosition + ray * th)), 1.0)).rgb;
  }

  vec4 glassTransmission(vec3 n, vec3 v, float roughness, vec3 specularColor, float specularF90, float dispersion, float ior, float th, vec3 atColor, float atDist) {
    vec3 light = through(n, v, ior, th);
    // Dispersion: red bends least, blue most (where it is non-zero: at the edges).
    if (dispersion > 0.01) {
      float spread = (ior - 1.0) * 0.025 * dispersion;
      light.r = through(n, v, ior - spread, th).r;
      light.b = through(n, v, ior + spread, th).b;
    }
    vec3 F = EnvironmentBRDF(n, v, specularColor, specularF90, roughness);
    return vec4((1.0 - F) * volumeAttenuation(th, atColor, atDist) * light, 1.0);
  }
#endif
`

const FRAG_BEGIN = /* glsl */ `
void main() {
  bool sideWall = vRestFace.w > 1.5;
  // Screen-space rates, taken before any fragment is discarded: of the outline distance, and of
  // the pane under the shard (its mip level).
  float fw = max(fwidth(vRestFace.z), 1e-7);
  vec2 rp = vRestFace.xy * uRes;
  paneLod = max(0.0, 0.5 * log2(max(dot(dFdx(rp), dFdx(rp)), dot(dFdy(rp), dFdy(rp)))));
  // Gone (it fades out as it reaches the camera).
  if (vLooseFade.y <= 0.002) discard;
  // The pane as the cover drew it here, cracks drawn in. At rest that is all there is (and the
  // shard sits exactly on the pixel it came from, so read that texel directly).
  vec3 restC = pane(vLooseFade.x > 0.0 ? rp : gl_FragCoord.xy);
  if (!sideWall) restC = crackInk(restC);
  if (vLooseFade.x <= 0.0) {
    gl_FragColor = vec4(restC, 1.0);
    return;
  }
  // Fracture rim (where the thickness map deepens) and micro-chamfer (a hair-wide roll-over:
  // physically uBevel wide, never under 1.25 device px so it stays crisp without aliasing).
  float rim = sideWall ? 1.0 : 1.0 - smoothstep(0.0, uRim, vRestFace.z);
  float bevel = sideWall ? 0.0 : 1.0 - smoothstep(0.0, max(1.25, uBevel / fw), vRestFace.z / fw);
`

const FRAG_ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
  // Micro-roughness only along the fracture seams.
  roughnessFactor += uMicro * rim * vnoise(vRestFace.xy * uRes * 0.35);
`

const FRAG_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
  // The micro-chamfer: within a hair of the outline the face rolls over, so each border catches
  // the studio as a crisp line, bright or dark depending on what it faces.
  normal = normalize(normal + vOutV * (2.0 * bevel));
`

const FRAG_DISPERSION = /* glsl */ `
#include <lights_physical_fragment>
  // Dispersion at the edges only: the rim, the chamfer and the side walls.
  material.dispersion *= max(bevel, rim * rim);
`

// Replaces three's transmission_fragment: thickness from the edge map, the pane as the light.
const FRAG_TRANSMISSION = /* glsl */ `
#ifdef USE_TRANSMISSION
  material.transmission = transmission;
  material.transmissionAlpha = 1.0;
  // Thickness map: hair-thin across the face (with a slight ripple), deepening through the
  // fracture rim; through a side wall the light crosses the full width of the edge.
  material.thickness = sideWall ? uSideThick : thickness * (0.75 + 0.5 * vnoise(vRestFace.xy * uRes * 0.05)) + uEdgeThick * rim * rim;
  material.attenuationDistance = attenuationDistance;
  material.attenuationColor = attenuationColor;
  vec3 tPos = vWorldPosition;
  vec3 tV = normalize(cameraPosition - tPos);
  vec3 tN = transformNormalByInverseViewMatrix(normal, viewMatrix);
  vec4 transmitted = glassTransmission(tN, tV, material.roughness, material.specularColorBlended, material.specularF90,
    material.dispersion, material.ior, material.thickness, material.attenuationColor, material.attenuationDistance);
  material.transmissionAlpha = mix(material.transmissionAlpha, transmitted.a, material.transmission);
  totalDiffuse = mix(totalDiffuse, transmitted.rgb, material.transmission);
#endif
`

const FRAG_END = /* glsl */ `
#include <colorspace_fragment>
  // At rest the pane exactly as the cover drew it; the glass's own light comes in as it works
  // loose. Near the camera the shard fades out (straight alpha; three blends it).
  gl_FragColor = vec4(mix(restC, gl_FragColor.rgb, vLooseFade.x), vLooseFade.y);
`

function inject(src: string, find: string, replace: string) {
  if (!src.includes(find)) throw new Error(`cover glass: "${find}" not found in the shader`)
  return src.replace(find, replace)
}

/**
 * The studio the glass reflects: three's RoomEnvironment, its walls a light grey like the page
 * the shards fly over, its panels turned down, plus softbox and strip lights and black flags
 * (the cards a photographer sets beside glass to draw its edges). They sit outside the cone the
 * pane reflects at rest, so a tumbling shard sweeps through light, dark and bright bands.
 * Prefiltered once (PMREM, a mipmapped half-float cube map).
 */
function studio(renderer: WebGLRenderer): WebGLCubeRenderTarget {
  const room = new RoomEnvironment()
  room.traverse((o) => {
    const m = (o as Mesh).material
    if (m instanceof MeshStandardMaterial) m.color.setScalar(m.side === BackSide ? 0.5 : 0.3)
    else if (m instanceof MeshLambertMaterial) m.emissiveIntensity *= 0.2
  })
  const box = new BoxGeometry()
  // World coordinates around the PMREM camera (the room scene itself sits 3.5 lower);
  // +z is behind the viewer, which the pane reflects at rest.
  const put = (material: MeshBasicMaterial | MeshLambertMaterial, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const m = new Mesh(box, material)
    m.position.set(x, y + 3.5, z)
    m.scale.set(sx, sy, sz)
    room.add(m)
  }
  const lamp = (k: number) => new MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: k })
  const black = new MeshBasicMaterial({ color: 0x000000 })
  put(lamp(8), 0, 13, 2, 12, 0.1, 5) //       overhead softbox
  put(lamp(16), 11, 1, 4, 0.1, 16, 1.1) //    tall strip, right
  put(lamp(11), -11, 1, 1, 0.1, 16, 0.8) //   tall strip, left
  put(lamp(9), 0, 8, -11, 16, 0.5, 0.1) //    high strip, ahead
  put(lamp(5), 0, -3.5, -9, 14, 0.35, 0.1) // low strip, ahead
  put(black, 10, 2, -5, 0.1, 18, 5) //        flag, right ahead
  put(black, -12, 3, 8, 0.1, 18, 3.5) //      flag, left behind
  put(black, 0, 14, -5, 22, 0.1, 2.5) //      flag, overhead ahead
  put(black, 0, -4.2, -2, 18, 0.1, 3) //      flag, on the floor
  const pmrem = new PMREMGenerator(renderer)
  const env = pmrem.fromScene(room, 0.012)
  pmrem.dispose()
  room.dispose() // geometries and materials, the lamps included
  return env
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

export class CoverShatter {
  /** Resolves once the portrait texture is on the GPU and the shaders are compiled and tried. */
  readonly ready: Promise<void>
  /** Called if the browser takes the WebGL context away. */
  onLost: (() => void) | null = null

  private canvas: HTMLCanvasElement
  private glass: GlassState
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 0.01, 10)
  /** The pane: the cover's frosted glass, drawn each frame into `paneTarget`. */
  private paneScene = new Scene()
  private paneMaterial: ShaderMaterial
  private paneTarget: WebGLRenderTarget
  private material: MeshPhysicalMaterial
  private mesh: Mesh<BufferGeometry, MeshPhysicalMaterial> | null = null
  private env: WebGLCubeRenderTarget | null = null
  private texture = new Texture()
  private aspect = 0
  private origin = new Vector2()
  private maxReach = 1
  private ro: ResizeObserver
  private shaderError = false
  private disposed = false

  /** Uniforms the shards add to MeshPhysicalMaterial (the objects are shared, so updates need no recompile). */
  private u = {
    uGlass: { value: null as Texture | null },
    uRes: { value: new Vector2(1, 1) },
    uP: { value: 0 },
    uD: { value: D },
    uCrack: { value: 0 },
    uOrigin: { value: this.origin },
    uAspect: { value: 1 },
    uDpr: { value: 1 },
    uBevel: { value: 0.0012 },
    uRim: { value: 0.006 },
    uEdgeThick: { value: 0.012 },
    uSideThick: { value: 0.06 },
    uMicro: { value: 0.04 },
  }

  constructor(canvas: HTMLCanvasElement, glass: GlassState, imageUrl: string) {
    this.canvas = canvas
    this.glass = glass
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, premultipliedAlpha: true, stencil: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = NoToneMapping
    // MeshPhysicalMaterial with transmission makes three render the opaque scene into a
    // half-float, mipmapped, multisampled target every frame for refraction to sample. The
    // shards read the pane instead and there is nothing opaque to render, so keep that target
    // tiny: an eighth of the canvas (e.g. 360 × 225 for a 2880 × 1800 canvas, about 1 MB rather
    // than about 55 MB at full size).
    this.renderer.transmissionResolutionScale = 0.125
    this.renderer.debug.onShaderError = (gl, program, vs, fs) => {
      this.shaderError = true
      console.error('cover glass: shader failed to compile', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
    }
    this.camera.position.set(0, 0, D)
    this.camera.lookAt(0, 0, 0)

    const t = this.texture
    t.minFilter = LinearFilter
    t.magFilter = LinearFilter
    t.generateMipmaps = false
    t.wrapS = t.wrapT = ClampToEdgeWrapping

    // Mipmapped, so tumbling shards read it without moiré; level 0 is the cover's exact pixels.
    this.paneTarget = new WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping })
    this.u.uGlass.value = this.paneTarget.texture
    this.paneMaterial = new ShaderMaterial({
      vertexShader: PANE_VERT,
      fragmentShader: PANE_FRAG,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uTex: { value: t },
        uRes: this.u.uRes,
        uImg: { value: new Vector2(1, 1) },
        uMouse: { value: new Vector2() },
        uRadius: { value: 0 },
        uSoft: { value: 1 },
        uOpen: { value: 0 },
        uFlute: { value: 26 },
        uTime: { value: 0 },
        uFocus: { value: new Vector2(0.5, 0.5) },
        uAnchor: { value: new Vector2(0.5, 0.5) },
      },
    })
    const quad = new Mesh(new PlaneGeometry(2, 2), this.paneMaterial)
    quad.frustumCulled = false
    this.paneScene.add(quad)

    this.material = new MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.04,
      transmission: 1,
      ior: 1.52, // crown glass
      thickness: THICKNESS,
      // Faint cool emerald: a few percent across a face, clearly green through an edge.
      attenuationColor: new Color('#bfe5d6'),
      attenuationDistance: 0.045,
      specularIntensity: 1,
      specularColor: 0xffffff,
      dispersion: 3,
      side: FrontSide,
      // Opaque in effect (alpha 1) until a shard fades out near the camera; the shards are
      // drawn back to front (see shards.ts), so that fade blends over the ones behind.
      transparent: true,
    })
    this.material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, this.u)
      let vs = shader.vertexShader
      vs = inject(vs, 'void main() {', VERT_HEAD)
      vs = inject(vs, '#include <beginnormal_vertex>', VERT_MOTION)
      vs = inject(vs, '#include <begin_vertex>', VERT_PLACE)
      shader.vertexShader = vs
      let fs = shader.fragmentShader
      fs = inject(fs, '#include <transmission_pars_fragment>', FRAG_GLASS)
      fs = inject(fs, 'void main() {', FRAG_BEGIN)
      fs = inject(fs, '#include <roughnessmap_fragment>', FRAG_ROUGHNESS)
      fs = inject(fs, '#include <normal_fragment_maps>', FRAG_NORMAL)
      fs = inject(fs, '#include <lights_physical_fragment>', FRAG_DISPERSION)
      fs = inject(fs, '#include <transmission_fragment>', FRAG_TRANSMISSION)
      fs = inject(fs, '#include <colorspace_fragment>', FRAG_END)
      shader.fragmentShader = fs
    }
    this.material.customProgramCacheKey = () => 'cover-glass'

    canvas.addEventListener('webglcontextlost', this.lost)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()

    this.ready = new Promise<void>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = async () => {
        try {
          if (this.disposed) throw new Error('disposed')
          t.image = img
          t.needsUpdate = true
          this.paneMaterial.uniforms.uImg.value.set(img.naturalWidth, img.naturalHeight)
          // Upload, prefilter the studio and compile now (at idle), not on the first scroll frame.
          this.renderer.initTexture(t)
          const ext = this.renderer.extensions
          // PMREM renders into half-float targets; without float colour buffers the glass keeps
          // its transmission, edges and tint and goes without reflections.
          if (ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float')) {
            this.env = studio(this.renderer)
            this.material.envMap = this.env.texture
          }
          // Compile off the main thread where the browser can (three warns when it cannot).
          if (ext.has('KHR_parallel_shader_compile')) await this.renderer.compileAsync(this.scene, this.camera)
          else this.renderer.compile(this.scene, this.camera)
          if (this.disposed) throw new Error('disposed')
          // One frame into the (still hidden) canvas: links the programs, allocates the targets and
          // surfaces a shader error now, so the cover can fall back to its crossfade.
          this.render(performance.now(), 0)
          if (this.shaderError) throw new Error('cover glass: shader error')
          resolve()
        } catch (e) {
          reject(e)
        }
      }
      img.onerror = () => {
        reportBroken(img, 'shatter texture')
        reject(new Error('portrait'))
      }
      img.src = imageUrl
    })
  }

  private lost = (e: Event) => {
    e.preventDefault()
    this.onLost?.()
  }

  /** Match the cover canvas exactly (same size, same rounding), and re-break the pane for a new shape. */
  private resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const W = Math.max(1, Math.round(this.canvas.clientWidth * dpr))
    const H = Math.max(1, Math.round(this.canvas.clientHeight * dpr))
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(W, H, false)
    this.paneTarget.setSize(W, H)
    const A = W / H
    this.camera.aspect = A
    this.camera.updateProjectionMatrix()
    const u = this.u
    u.uRes.value.set(W, H)
    u.uAspect.value = A
    u.uDpr.value = dpr
    if (Math.abs(A - this.aspect) > 1e-3) {
      this.aspect = A
      this.rebuild(A, W > H)
    }
  }

  private rebuild(A: number, wide: boolean) {
    // The crack starts at the eyes, where the cover keeps them.
    const ox = 0, oy = 0.5 - eyeLine(wide)
    this.origin.set(ox, oy)
    this.maxReach = Math.max(...[[-A / 2, -0.5], [A / 2, -0.5], [-A / 2, 0.5], [A / 2, 0.5]].map(([x, y]) => Math.hypot(x - ox, y - oy)))
    const s = buildShards(A, { origin: [ox, oy], count: Math.round(Math.min(165, Math.max(90, 80 + 45 * A))), thickness: THICKNESS })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(s.position, 3))
    g.setAttribute('normal', new BufferAttribute(s.normal, 3))
    g.setAttribute('aRest', new BufferAttribute(s.rest, 2))
    g.setAttribute('aFace', new BufferAttribute(s.face, 2))
    g.setAttribute('aOut', new BufferAttribute(s.out, 3))
    g.setAttribute('aPivot', new BufferAttribute(s.pivot, 3))
    g.setAttribute('aShard', new BufferAttribute(s.shard, 4))
    g.setAttribute('aAxis', new BufferAttribute(s.axis, 4))
    g.setAttribute('aDrift', new BufferAttribute(s.drift, 3))
    if (this.mesh) {
      this.mesh.geometry.dispose()
      this.mesh.geometry = g
    } else {
      this.mesh = new Mesh(g, this.material)
      this.mesh.frustumCulled = false // it moves in the vertex shader
      this.scene.add(this.mesh)
    }
  }

  /** Draw the shards at progress p (0..1), with the cover's current glass values. */
  render(now: number, p: number) {
    if (this.disposed) return
    const pu = this.paneMaterial.uniforms
    const G = this.glass
    pu.uMouse.value.set(G.mouse[0], G.mouse[1])
    pu.uRadius.value = G.radius
    pu.uSoft.value = G.soft
    pu.uOpen.value = G.open
    pu.uFlute.value = G.flute
    pu.uFocus.value.set(G.focus[0], G.focus[1])
    pu.uAnchor.value.set(G.anchor[0], G.anchor[1])
    pu.uTime.value = (now - G.t0) / 1000
    const u = this.u
    u.uP.value = p
    // The crack front reaches the farthest corner by p = 0.18, quick at first then slowing.
    const c = clamp01(p / 0.18)
    u.uCrack.value = this.maxReach * 1.08 * (1 - (1 - c) ** 3)
    const r = this.renderer
    r.setRenderTarget(this.paneTarget)
    r.render(this.paneScene, this.camera)
    r.setRenderTarget(null)
    r.render(this.scene, this.camera)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.ro.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.mesh?.geometry.dispose()
    this.material.dispose()
    this.paneScene.traverse((o) => (o as Mesh).geometry?.dispose())
    this.paneMaterial.dispose()
    this.paneTarget.dispose()
    this.env?.dispose()
    this.texture.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss() // also frees three's internal transmission target
  }
}
