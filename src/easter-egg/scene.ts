import {
  ACESFilmicToneMapping,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  LinearSRGBColorSpace,
  MathUtils,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadCharacter, makeCeramic, type CharacterParts, type LoadedCharacter } from './character'
import { createDust } from './particles'

/**
 * EasterEggScene: the hidden post-footer sequence. Owns its own WebGLRenderer on the stage
 * canvas (the site's only other WebGL context is the raw WebGL1 cover shader, which has no
 * Three.js renderer to share). It is created only once the easter egg is unlocked and torn
 * down completely by `dispose()`.
 *
 * Inputs: `setProgress(t)` (0..1, already scrubbed by the scroll rig), `setVelocity(px/s)`,
 * `setPointer(x, y)` (−1..1). Rendering runs only while `setActive(true)` and the tab is visible.
 * Nothing is allocated per frame: every vector and colour used in `frame()` is preallocated.
 */

const NIGHT = 0x0b0c0f
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const remap = (x: number, a: number, b: number) => clamp01((x - a) / (b - a))
const smooth = (x: number) => x * x * (3 - 2 * x)
const window01 = (t: number, a: number, b: number, c: number, d: number) => smooth(remap(t, a, b)) * (1 - smooth(remap(t, c, d)))
/** Frame-rate-independent damping factor. */
const damp = (lambda: number, dt: number) => 1 - Math.exp(-lambda * dt)

// Rim light hue across t, in OKLCH (L, C, hue°): accent blue → violet → warm coral.
// Interpolating in OKLCH keeps the middle saturated instead of passing through grey.
const RIM: [number, number, number, number][] = [
  [0, 0.66, 0.2, 268],
  [0.5, 0.68, 0.2, 300],
  [1, 0.78, 0.15, 395], // 395° = 35°, unwrapped so the hue keeps turning the same way
]

/** OKLCH → linear sRGB, written into `out` (gamut-clipped). */
function oklch(L: number, C: number, hDeg: number, out: Color) {
  const h = (hDeg * Math.PI) / 180
  const a = C * Math.cos(h), b = C * Math.sin(h)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  out.setRGB(
    clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    LinearSRGBColorSpace,
  )
}

export type SceneOptions = { reducedMotion: boolean; modelUrl: string }

export class EasterEggScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(45, 1, 0.05, 80)
  private pmrem: PMREMGenerator
  private ceramic = makeCeramic()
  private dust: ReturnType<typeof createDust>
  private rim = new DirectionalLight(0xffffff, 6)
  private key = new DirectionalLight(0xeef2ff, 2.1)
  private hemi = new HemisphereLight(0xdfe6ff, 0x101015, 0.35)
  private fog = new FogExp2(NIGHT, 0.2)
  private figure = new Group() // drifts and tumbles; the loaded character goes inside
  private character: LoadedCharacter | null = null
  private parts: CharacterParts = { head: null, torso: null }
  private headBase = new Vector3() // rest rotation of the head/torso parts (x, y, z)
  private torsoBase = new Vector3()

  // Camera path: from far out, round to the front, close in, then past the left shoulder.
  private curve = new CatmullRomCurve3(
    [new Vector3(0.0, 0.8, 15), new Vector3(2.4, 1.1, 8.5), new Vector3(1.5, 0.75, 4.6), new Vector3(0.55, 0.6, 2.4), new Vector3(-0.35, 0.62, 1.15), new Vector3(-0.62, 0.55, -0.4), new Vector3(-0.3, 0.45, -5)],
    false,
    'centripetal',
    0.5,
  )

  // Preallocated scratch for the frame loop.
  private camPos = new Vector3()
  private look = new Vector3(0, 0.7, 0)
  private lookWant = new Vector3()
  private headWorld = new Vector3()
  private rimColor = new Color()

  private t = 0
  private velIn = 0
  private vel = 0 // smoothed 0..1
  private travel = 0
  private pointerIn = { x: 0, y: 0 }
  private pointer = { x: 0, y: 0 }
  private active = false
  private raf = 0
  private last = 0
  private start = performance.now()
  private disposed = false
  private ro: ResizeObserver
  private dprQuery: MediaQueryList | null = null
  private reduced: boolean

  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, opts: SceneOptions) {
    this.canvas = canvas
    this.reduced = opts.reducedMotion
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.dpr())
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1

    this.scene.background = new Color(NIGHT)
    this.scene.fog = this.fog
    this.pmrem = new PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.scene.environment = this.pmrem.fromScene(room, 0.04).texture
    this.scene.environmentIntensity = 0.32
    room.traverse((o) => (o as Object3D & { geometry?: { dispose(): void } }).geometry?.dispose())

    this.key.position.set(3, 5, 4)
    this.rim.position.set(-4, 2.4, -5) // raking, from behind-left
    this.scene.add(this.key, this.rim, this.hemi, this.figure)

    this.dust = createDust(1600, this.dpr())
    this.scene.add(this.dust.points)

    void loadCharacter(opts.modelUrl, this.ceramic).then((c) => {
      if (this.disposed) return c.dispose()
      this.character = c
      this.parts = c.parts
      if (c.parts.head) this.headBase.set(c.parts.head.rotation.x, c.parts.head.rotation.y, c.parts.head.rotation.z)
      if (c.parts.torso) this.torsoBase.set(c.parts.torso.rotation.x, c.parts.torso.rotation.y, c.parts.torso.rotation.z)
      this.figure.add(c.object)
      void this.renderer.compileAsync(this.scene, this.camera).then(() => this.renderOnce())
    })

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.watchDpr()
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resize()
  }

  /** Which model ended up on stage (for diagnostics). */
  get source() {
    return this.character?.source ?? 'loading'
  }

  setProgress(t: number) {
    this.t = clamp01(t)
    if (this.reduced || !this.active) this.renderOnce()
  }
  setVelocity(pxPerSecond: number) {
    this.velIn = Math.min(1, Math.abs(pxPerSecond) / 2600)
  }
  setPointer(x: number, y: number) {
    this.pointerIn.x = x
    this.pointerIn.y = y
  }
  setActive(on: boolean) {
    this.active = on
    if (on && !this.reduced && !document.hidden) this.loop()
    else this.stop()
  }

  private dpr() {
    return Math.min(window.devicePixelRatio || 1, 2)
  }

  private watchDpr() {
    this.dprQuery?.removeEventListener('change', this.onDpr)
    this.dprQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
    this.dprQuery.addEventListener('change', this.onDpr)
  }
  private onDpr = () => {
    this.renderer.setPixelRatio(this.dpr())
    this.dust.setPixelRatio(this.dpr())
    this.watchDpr()
    this.resize()
  }

  private onVisibility = () => {
    if (document.hidden) this.stop()
    else if (this.active && !this.reduced) this.loop()
  }

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Portrait screens: pull back a little so the figure still fits.
    this.camera.zoom = w < h ? 0.78 : 1
    this.camera.updateProjectionMatrix()
    this.renderOnce()
  }

  private loop() {
    if (this.raf) return
    this.last = performance.now()
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.frame(dt, (now - this.start) / 1000)
    }
    this.raf = requestAnimationFrame(tick)
  }
  private stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }
  private renderOnce() {
    if (this.disposed) return
    this.frame(0, this.reduced ? 0 : (performance.now() - this.start) / 1000)
  }

  /** One frame of the choreography. No allocations in here. */
  private frame(dt: number, time: number) {
    const t = this.reduced ? 0.5 : this.t
    const k = damp(5, dt)
    this.vel += (this.velIn - this.vel) * damp(4, dt)
    this.velIn *= 1 - damp(2.5, dt) // velocity decays when scrolling stops
    this.pointer.x += (this.pointerIn.x - this.pointer.x) * damp(3.5, dt)
    this.pointer.y += (this.pointerIn.y - this.pointer.y) * damp(3.5, dt)
    this.travel += this.vel * dt * 6

    // Stage 1 (0–0.28) emergence: out of the deep fog, tumbling, growing in.
    const e1 = smooth(remap(t, 0, 0.28))
    const ease1 = 1 - (1 - e1) ** 3
    // Stage 3 (0.55–0.85) weightless drift + pointer parallax weight.
    const w3 = window01(t, 0.5, 0.6, 0.82, 0.9)
    // Stage 4 (0.72–1) dive past the shoulder and dissolve.
    const e4 = smooth(remap(t, 0.72, 1))

    const f = this.figure
    const idle = 0.35 + 0.65 * w3
    f.position.set(
      Math.sin(time * 0.21) * 0.05 * idle,
      Math.sin(time * 0.43) * 0.06 * idle + Math.sin(time * 0.17) * 0.03,
      MathUtils.lerp(-26, 0, ease1),
    )
    f.rotation.set(
      MathUtils.lerp(-0.55, 0.06, ease1) + Math.sin(time * 0.31) * 0.04 * idle,
      MathUtils.lerp(1.1, -0.25, ease1) + Math.sin(time * 0.13) * 0.22 * idle + this.pointer.x * 0.25 * w3,
      MathUtils.lerp(0.85, 0.1, ease1) + Math.sin(time * 0.19) * 0.05 * idle,
    )
    f.scale.setScalar(MathUtils.lerp(0.72, 1, ease1))

    // Head and torso follow the pointer a little (damped), more during stage 3.
    const pw = 0.25 + 0.75 * w3
    const head = this.parts.head, torso = this.parts.torso
    if (head) head.rotation.set(this.headBase.x - this.pointer.y * 0.28 * pw, this.headBase.y + this.pointer.x * 0.45 * pw, this.headBase.z)
    if (torso) torso.rotation.set(this.torsoBase.x - this.pointer.y * 0.06 * pw, this.torsoBase.y + this.pointer.x * 0.12 * pw, this.torsoBase.z)

    // Stage 2 (0.28–0.72) camera along the spline; stage 4 the rest of it.
    const u = t < 0.28 ? 0 : t < 0.72 ? 0.68 * smooth(remap(t, 0.28, 0.72)) : 0.68 + 0.32 * remap(t, 0.72, 1) ** 1.6
    this.curve.getPointAt(u, this.camPos)
    this.camera.position.copy(this.camPos)

    // Damped look-at: the head while it approaches, then ahead into the void for the dive.
    if (head) head.getWorldPosition(this.headWorld)
    else this.headWorld.set(0, 0.75, f.position.z)
    this.lookWant.copy(this.headWorld)
    this.lookWant.y -= 0.12 * (1 - e1)
    if (e4 > 0) {
      this.lookWant.x += (-0.2 - this.lookWant.x) * e4
      this.lookWant.y += (0.45 - this.lookWant.y) * e4
      this.lookWant.z += (-8 - this.lookWant.z) * e4
    }
    if (dt === 0) this.look.copy(this.lookWant)
    else this.look.lerp(this.lookWant, k)
    this.camera.lookAt(this.look)
    // Orbital banking: leans into the curve, plus a touch of pointer.
    this.camera.rotateZ(Math.sin(u * Math.PI) * 0.1 - this.pointer.x * 0.025)

    // FOV warp with scroll speed (45° → 60°), and the portrait zoom kept.
    const fov = 45 + 15 * this.vel
    if (Math.abs(fov - this.camera.fov) > 0.02) {
      this.camera.fov = fov
      this.camera.updateProjectionMatrix()
    }

    // Fog gate in, fog + exposure dissolve out.
    this.fog.density = MathUtils.lerp(0.16, 0.034, e1) + e4 * e4 * 0.45
    this.renderer.toneMappingExposure = 1 - 0.9 * smooth(remap(t, 0.86, 1))

    // Rim hue across t (OKLCH), and it strengthens as the figure arrives.
    const seg = t < RIM[1][0] ? 0 : 1
    const a = RIM[seg], b = RIM[seg + 1]
    const s = remap(t, a[0], b[0])
    oklch(MathUtils.lerp(a[1], b[1], s), MathUtils.lerp(a[2], b[2], s), MathUtils.lerp(a[3], b[3], s), this.rimColor)
    this.rim.color.copy(this.rimColor)
    this.rim.intensity = 3 + 5 * e1

    this.dust.update(time, this.vel, this.travel)
    this.renderer.render(this.scene, this.camera)
  }

  /** Free everything: GPU resources, listeners, the loop. Safe to call twice. */
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stop()
    this.ro.disconnect()
    this.dprQuery?.removeEventListener('change', this.onDpr)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.character?.dispose()
    this.ceramic.dispose()
    this.dust.dispose()
    this.scene.environment?.dispose()
    this.pmrem.dispose()
    this.renderer.renderLists.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss() // give the context back right away (browsers cap live contexts)
  }
}
