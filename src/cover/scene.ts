import {
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  FrontSide,
  LinearFilter,
  Mesh,
  NoToneMapping,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  WebGLRenderer,
} from 'three'
import { eyeLine, GLASS_GLSL, type GlassState } from './glass'
import { buildShards } from './shards'

/**
 * CoverShatter: the cover glass as shards, for the scroll transition from the cover to the intro.
 *
 * The camera sees the pane (z = 0, one unit tall) edge to edge, so at rest every shard covers
 * exactly the pixels it came from, and paints them with the same fluted-glass function as the
 * cover (`GLASS_GLSL`), fed by the cover's own per-frame values (`GlassState`). The swap from
 * the cover canvas to this one is therefore invisible.
 *
 * Everything that moves is a pure function of the scroll progress p (no simulation), so
 * scrolling back reassembles the pane exactly:
 *   0.00–0.18  hairline cracks spread from the eyes; shards settle a hair out of the pane
 *   0.18–0.88  shards come loose with a radial stagger, tumble, and accelerate toward and
 *              past the camera (+z), dissolving as they reach it
 * Light (specular rims, chromatic glints, fresnel) scales with how loose a shard is, so it is
 * exactly zero at rest. One draw call; nothing is allocated per frame.
 */

const FOV = 30
/** Camera distance at which a one-unit-tall pane fills the view. */
const D = 0.5 / Math.tan(((FOV / 2) * Math.PI) / 180)
const THICKNESS = 0.007

const VERT = /* glsl */ `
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
varying vec2 vRest;
varying vec2 vFace;
varying vec3 vN;
varying vec3 vOut;
varying vec3 vPos;
varying float vLoose;
varying float vFade;

vec3 turn(vec3 v, vec3 k, float a) { // Rodrigues
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

void main() {
  // Crack: once the front has passed a shard, it settles a hair out of the pane.
  float ct = clamp((uCrack - aShard.x) / 0.12, 0.0, 1.0);
  // Shatter: radial stagger (the middle first, the edges last, all gone by 0.88), then an
  // accelerating flight toward and past the camera.
  float delay = 0.18 + 0.5 * aShard.y + 0.05 * aShard.z;
  float q = clamp((uP - delay) / 0.15, 0.0, 1.0);
  float ang = (aShard.w - 0.5) * 0.05 * ct + aAxis.w * pow(q, 1.3);
  vec3 k = aAxis.xyz;
  vec3 sep = vec3(aDrift.xy * (0.0015 + 0.0025 * aShard.z), (aShard.w - 0.5) * 0.012) * ct;
  vec3 fly = vec3(aDrift.xy * aDrift.z * pow(q, 1.6), (uD + 0.45) * pow(q, 2.2));
  vec4 mv = modelViewMatrix * vec4(aPivot + turn(position, k, ang) + sep + fly, 1.0);
  gl_Position = projectionMatrix * mv;
  vRest = aRest;
  vFace = aFace;
  vN = normalMatrix * turn(normal, k, ang);
  vOut = normalMatrix * turn(aOut, k, ang);
  vPos = mv.xyz;
  vLoose = max(0.3 * ct, smoothstep(0.0, 0.2, q));
  vFade = 1.0 - smoothstep(uD - 0.8, uD - 0.2, aPivot.z + fly.z);
}`

const FRAG = /* glsl */ `
${GLASS_GLSL}
uniform vec2  uOrigin;   // crack origin (world)
uniform float uCrack;    // crack front radius (world)
uniform float uAspect;
uniform float uDpr;
uniform float uBevel;    // bevel width (world)
varying vec2 vRest;
varying vec2 vFace;
varying vec3 vN;
varying vec3 vOut;
varying vec3 vPos;
varying float vLoose;
varying float vFade;

void main() {
  // Dissolve near the camera (a fixed screen-space dither, so it does not crawl).
  if (vFade < 0.999 && hash(floor(gl_FragCoord.xy)) > vFade) discard;

  vec3 c = glassColor(vRest * uRes);
  bool side = vFace.y > 1.5;

  // Hairline cracks along the shard outlines, inside the spreading front.
  vec2 w = vec2((vRest.x - 0.5) * uAspect, vRest.y - 0.5) - uOrigin;
  float a = atan(w.y, w.x);
  float reach = uCrack * (1.0 + 0.14 * sin(a * 5.0 + 1.7) * sin(a * 3.0 - 0.4));
  float cracked = smoothstep(0.0, 0.025, reach - length(w));
  if (!side && cracked > 0.0) {
    float px = vFace.x * uRes.y; // distance to the outline, device px
    float line = 1.0 - smoothstep(0.3 * uDpr, 0.95 * uDpr, px);
    float halo = 1.0 - smoothstep(0.95 * uDpr, 3.2 * uDpr, px);
    // Bright fracture face on dark glass, a dark one on light glass, with a faint shadow beside it.
    float lum = dot(c, vec3(0.299, 0.587, 0.114));
    vec3 ink = mix(vec3(0.99, 0.99, 0.98), c * 0.5, smoothstep(0.55, 0.85, lum));
    c *= 1.0 - 0.1 * (halo - line) * cracked;
    c = mix(c, ink, line * 0.85 * cracked);
  }

  // Light, only once a shard has come loose: zero at rest.
  float d = vLoose;
  if (d > 0.0) {
    vec3 N = normalize(vN);
    vec3 O = normalize(vOut);
    vec3 V = normalize(-vPos);
    vec3 L = normalize(vec3(-0.62, 0.58, 0.53));
    // The bevel is shaded, not modelled: near the outline the normal tips outward.
    float bevel = side ? 0.0 : 1.0 - smoothstep(0.0, uBevel, vFace.x);
    vec3 Nb = normalize(N + O * 1.3 * bevel);
    if (side) c = mix(c, c * 0.5 + vec3(0.05, 0.09, 0.08), d); // the green-grey of a glass edge
    else if (vFace.y > 0.5) c *= 1.0 - 0.14 * d;                // seen from behind
    c *= mix(1.0, 0.8 + 0.28 * max(dot(Nb, L), 0.0), d);
    // Chromatic glint: each channel's highlight sits at a slightly different angle.
    vec3 Lr = normalize(L + vec3(0.06, 0.03, 0.0));
    vec3 Lb = normalize(L - vec3(0.06, 0.03, 0.0));
    float e = side ? 1.0 : bevel;
    vec3 spec = vec3(
      pow(max(dot(Nb, normalize(Lr + V)), 0.0), 60.0),
      pow(max(dot(Nb, normalize(L + V)), 0.0), 60.0),
      pow(max(dot(Nb, normalize(Lb + V)), 0.0), 60.0));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    c += (spec * (0.8 + 1.2 * e) + fres * 0.35) * d;
  }
  gl_FragColor = vec4(c, 1.0);
}`

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

export class CoverShatter {
  /** Resolves once the portrait texture is on the GPU and the shader is compiled. */
  readonly ready: Promise<void>
  /** Called if the browser takes the WebGL context away. */
  onLost: (() => void) | null = null

  private canvas: HTMLCanvasElement
  private glass: GlassState
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 0.01, 10)
  private material: ShaderMaterial
  private mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null
  private texture = new Texture()
  private aspect = 0
  private origin = new Vector2()
  private maxReach = 1
  private ro: ResizeObserver
  private disposed = false

  constructor(canvas: HTMLCanvasElement, glass: GlassState, imageUrl: string) {
    this.canvas = canvas
    this.glass = glass
    const dpr = Math.min(devicePixelRatio || 1, 2)
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, premultipliedAlpha: true, stencil: false, powerPreference: 'high-performance' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.toneMapping = NoToneMapping
    this.camera.position.set(0, 0, D)
    this.camera.lookAt(0, 0, 0)

    const t = this.texture
    t.minFilter = LinearFilter
    t.magFilter = LinearFilter
    t.generateMipmaps = false
    t.wrapS = t.wrapT = ClampToEdgeWrapping

    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: FrontSide,
      toneMapped: false,
      uniforms: {
        uTex: { value: t },
        uRes: { value: new Vector2(1, 1) },
        uImg: { value: new Vector2(1, 1) },
        uMouse: { value: new Vector2() },
        uRadius: { value: 0 },
        uSoft: { value: 1 },
        uOpen: { value: 0 },
        uFlute: { value: 26 },
        uTime: { value: 0 },
        uFocus: { value: new Vector2(0.5, 0.5) },
        uAnchor: { value: new Vector2(0.5, 0.5) },
        uP: { value: 0 },
        uD: { value: D },
        uCrack: { value: 0 },
        uOrigin: { value: this.origin },
        uAspect: { value: 1 },
        uDpr: { value: 1 },
        uBevel: { value: 0.003 },
      },
    })

    canvas.addEventListener('webglcontextlost', this.lost)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()

    this.ready = new Promise<void>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        if (this.disposed) return reject(new Error('disposed'))
        t.image = img
        t.needsUpdate = true
        this.material.uniforms.uImg.value.set(img.naturalWidth, img.naturalHeight)
        // Upload and compile now (at idle), not on the first scroll frame.
        this.renderer.initTexture(t)
        if (this.mesh) this.renderer.compile(this.scene, this.camera)
        resolve()
      }
      img.onerror = () => reject(new Error('portrait'))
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
    const A = W / H
    this.camera.aspect = A
    this.camera.updateProjectionMatrix()
    const u = this.material.uniforms
    u.uRes.value.set(W, H)
    u.uAspect.value = A
    u.uDpr.value = dpr
    u.uBevel.value = (3 * dpr) / H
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
    const u = this.material.uniforms
    const G = this.glass
    u.uMouse.value.set(G.mouse[0], G.mouse[1])
    u.uRadius.value = G.radius
    u.uSoft.value = G.soft
    u.uOpen.value = G.open
    u.uFlute.value = G.flute
    u.uFocus.value.set(G.focus[0], G.focus[1])
    u.uAnchor.value.set(G.anchor[0], G.anchor[1])
    u.uTime.value = (now - G.t0) / 1000
    u.uP.value = p
    // The crack front reaches the farthest corner by p = 0.18, quick at first then slowing.
    const c = clamp01(p / 0.18)
    u.uCrack.value = this.maxReach * 1.08 * (1 - (1 - c) ** 3)
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.ro.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.mesh?.geometry.dispose()
    this.material.dispose()
    this.texture.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
