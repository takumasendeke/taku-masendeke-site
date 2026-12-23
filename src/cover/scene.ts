import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  ClampToEdgeWrapping,
  Color,
  CustomBlending,
  DataTexture,
  DstColorFactor,
  FloatType,
  GLSL3,
  type IUniform,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearMipmapNearestFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  NormalBlending,
  NoToneMapping,
  PlaneGeometry,
  RawShaderMaterial,
  RedFormat,
  RGBAFormat,
  Scene,
  SrcColorFactor,
  Texture,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { reportBroken } from '../lib/media'
import { fracture, TEXELS } from './fracture'
import { eyeLine, type GlassState } from './glass'
import { inkOf, type RGB, shownAs } from './ink'
import { BEHIND_FRAG, COPY_FRAG, D, FROST_FRAG, GLASS_FRAG, GLASS_VERT, LENS, PLAIN_FRAG, QUAD_VERT, SHADOW_FRAG, SHADOW_VERT, SOFT_FRAG } from './optics'

/**
 * The breaking glass (Three.js for the plumbing, its own shaders: `optics.ts`).
 *
 * The photograph stands BEHIND a pane of reeded glass. `fracture.ts` breaks that pane along its own
 * ribs, once per window shape, into shards and chips that know when they come away and how they
 * were thrown; the vertex shader then puts each one where it is at any moment. So where a piece is
 * follows from the scroll alone (but for a very slight drift in mid-air), and scrolling back
 * reassembles the pane exactly.
 *
 * A frame, each pass only when it is needed:
 *   cast → shade    the shadows the loose glass throws on what is behind it, with the bright lines
 *                   its ribs focus into them; small, then softened
 *   behind          what is behind the glass: the page's ground and type, the photograph in front
 *                   of them for as long as it is there, and the shadows; half size
 *   frost           that, through the cover's frosting; quarter size, with mipmaps for the parts out
 *                   of focus
 *   among           the frost with the far shards in front of it: what the near shards look
 *                   through, so glass shows through glass; quarter size
 *   the canvas      the photograph, sharp, where the glass has gone; then the glass
 *
 * The name is ON the glass (`letter()` draws it into a texture, `ink.ts`), so it breaks with it;
 * Life's intro is behind it, so the last shards bend it as they fall.
 */

/** The smallest the glass is drawn on a slow machine, against its full resolution. */
const MIN_SCALE = 0.5
/** No shadow, in the shadow target: it holds half the light. */
const HALF = new Color().setRGB(0.5, 0.5, 0.5)
/** A display colour, kept as it is (three would convert a hex value to its working space). */
const keep = (to: Color, [r, g, b]: RGB) => to.setRGB(r / 255, g / 255, b / 255)

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/**
 * Scroll progress → the glass's own time. In step while it cracks, then slow motion while the first
 * pieces hang in the air, then faster and faster as the rest comes down.
 */
const PACE = [[0, 0, 1], [0.2, 0.2, 1], [0.34, 0.3, 0.62], [0.52, 0.415, 0.7], [0.94, 0.86, 1.35], [1, 0.94, 1.3]] as const
function timeAt(p: number) {
  let i = 1
  while (i < PACE.length - 1 && p > PACE[i][0]) i++
  const [x0, y0, m0] = PACE[i - 1], [x1, y1, m1] = PACE[i]
  const h = x1 - x0, u = clamp01((p - x0) / h), v = 1 - u
  return y0 * v * v * (1 + 2 * u) + m0 * h * u * v * v + y1 * u * u * (3 - 2 * u) - m1 * h * u * u * v
}

/** By this progress the last of the glass has gone; there is nothing left to draw. */
export const CLEAR = 0.96

export class CoverShatter {
  /** Resolves once the portrait is on the GPU and the shaders are compiled and tried. */
  readonly ready: Promise<void>
  /** Called if the browser takes the WebGL context away. */
  onLost: (() => void) | null = null

  private canvas: HTMLCanvasElement
  private glass: GlassState
  private renderer: WebGLRenderer
  private camera = new Camera()
  private texture = new Texture()
  private none: DataTexture
  private name: Texture | null = null
  private page: Texture | null = null
  private data: DataTexture | null = null
  private geometry = new BufferGeometry()
  /** The far shards alone: the same buffers, a shorter draw. */
  private far = new BufferGeometry()
  private quad = new PlaneGeometry(2, 2)
  private cast: WebGLRenderTarget
  private shade: WebGLRenderTarget
  private behind: WebGLRenderTarget
  private frost: WebGLRenderTarget
  private among: WebGLRenderTarget
  private materials: RawShaderMaterial[] = []
  private scenes = { shadow: new Scene(), soft: new Scene(), behind: new Scene(), frost: new Scene(), among: new Scene(), view: new Scene() }
  private meshes: Mesh<BufferGeometry, RawShaderMaterial>[] = []
  private shape = ''
  private shaded = true
  private type: [HTMLElement, HTMLElement] | null = null
  private later = 0
  private size = { W: 1, H: 1, dpr: 1 }
  private scale = 1
  /** The frame clock (keepUp): the last frame, how long recent ones took, and what a smaller drawing has to beat. */
  private watch = { last: 0, p: -1, moving: false, took: new Float32Array(15), sum: 0, n: 0, before: 0, from: 1, done: false, again: false }
  private ro: ResizeObserver
  private shaderError = false
  private disposed = false

  private u = {
    uTex: { value: this.texture as Texture },
    uRes: { value: new Vector2(1, 1) },
    uHalf: { value: new Vector2(1, 1) },
    uQuarter: { value: new Vector2(1, 1) },
    uImg: { value: new Vector2(1, 1) },
    uMouse: { value: new Vector2() },
    uRadius: { value: 0 },
    uSoft: { value: 1 },
    uOpen: { value: 0 },
    uFlute: { value: 26 },
    uTime: { value: 0 },
    uFocus: { value: new Vector2(0.5, 0.5) },
    uAnchor: { value: new Vector2(0.5, 0.5) },
    uData: { value: null as Texture | null },
    uT: { value: 0 },
    uClock: { value: 0 },
    uThick: { value: 0.007 },
    uRibWidth: { value: 0.03 },
    uAspect: { value: 1 },
    uCam: { value: D },
    uLens: { value: LENS },
    uDpr: { value: 1 },
    uScale: { value: 1 },
    uReach: { value: 1 },
    uFirstNear: { value: 0 },
    uImpact: { value: new Vector2() },
    uLight: { value: new Vector2() },
    uCast0: { value: null as Texture | null },
    uShade: { value: null as Texture | null },
    uShadeSize: { value: new Vector2(1, 1) },
    uBehind: { value: null as Texture | null },
    uFrost: { value: null as Texture | null },
    uAmong: { value: null as Texture | null },
    uName: { value: null as Texture | null },
    uNameInk: { value: new Color(1, 1, 1) },
    uNameOn: { value: 0 },
    uPage: { value: null as Texture | null },
    uPageFade: { value: new Vector2(0, 1) },
    uGround: { value: new Color(1, 1, 1) },
    uInk: { value: new Color(0, 0, 0) },
    uPhoto: { value: 1 },
    uZoom: { value: 1 },
    uCast: { value: new Vector2(0.24, -0.38) },
    uGap: { value: 0.05 },
    uShadows: { value: 1 },
  }

  constructor(canvas: HTMLCanvasElement, glass: GlassState, imageUrl: string) {
    this.canvas = canvas
    this.glass = glass
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const r = (this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: dpr < 1.5, premultipliedAlpha: true, stencil: false, powerPreference: 'high-performance' }))
    r.toneMapping = NoToneMapping
    r.setPixelRatio(1)
    r.autoClear = false
    r.debug.onShaderError = (gl, program, vs, fs) => {
      this.shaderError = true
      console.error('cover glass: shader failed to compile', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
    }

    const t = this.texture
    t.minFilter = t.magFilter = LinearFilter
    t.generateMipmaps = false
    t.wrapS = t.wrapT = ClampToEdgeWrapping
    this.none = new DataTexture(new Uint8Array([0]), 1, 1, RedFormat)
    this.none.needsUpdate = true

    const target = (mipmaps = false, depthBuffer = false) =>
      new WebGLRenderTarget(1, 1, { depthBuffer, stencilBuffer: false, generateMipmaps: mipmaps, minFilter: mipmaps ? LinearMipmapNearestFilter : LinearFilter, magFilter: LinearFilter, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping })
    this.cast = target()
    this.shade = target()
    this.behind = target()
    this.frost = target(true)
    this.among = target(true, true)
    const u = this.u
    u.uCast0.value = this.cast.texture
    u.uShade.value = this.shade.texture
    u.uBehind.value = this.behind.texture
    u.uFrost.value = this.frost.texture
    u.uAmong.value = this.among.texture
    u.uName.value = u.uPage.value = this.none

    const make = (vertexShader: string, fragmentShader: string, more: ConstructorParameters<typeof RawShaderMaterial>[0] = {}) => {
      const m = new RawShaderMaterial({ vertexShader, fragmentShader, uniforms: u as Record<string, IUniform>, glslVersion: GLSL3, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending, ...more })
      this.materials.push(m)
      return m
    }
    const add = (scene: Scene, geometry: BufferGeometry, material: RawShaderMaterial, order = 0) => {
      const m = new Mesh(geometry, material)
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
      this.meshes.push(m)
    }
    const glassy = { blending: NormalBlending, premultipliedAlpha: true, transparent: true, depthTest: true, depthWrite: true } as const
    this.resize()
    // Shadows multiply: twice what is there times what is drawn, so one half changes nothing.
    add(this.scenes.shadow, this.geometry, make(SHADOW_VERT, SHADOW_FRAG, { blending: CustomBlending, blendSrc: DstColorFactor, blendDst: SrcColorFactor, transparent: true }))
    add(this.scenes.soft, this.quad, make(QUAD_VERT, SOFT_FRAG))
    add(this.scenes.behind, this.quad, make(QUAD_VERT, BEHIND_FRAG))
    add(this.scenes.frost, this.quad, make(QUAD_VERT, FROST_FRAG))
    add(this.scenes.among, this.quad, make(QUAD_VERT, COPY_FRAG))
    add(this.scenes.among, this.far, make(GLASS_VERT, GLASS_FRAG, { ...glassy, defines: { AMONG: 1 } }), 1)
    add(this.scenes.view, this.quad, make(QUAD_VERT, PLAIN_FRAG))
    add(this.scenes.view, this.geometry, make(GLASS_VERT, GLASS_FRAG, glassy), 1)

    canvas.addEventListener('webglcontextlost', this.lost)
    this.ro = new ResizeObserver(() => {
      window.clearTimeout(this.later)
      this.later = window.setTimeout(() => {
        if (this.resize() && this.type) this.letter(...this.type)
      }, 120)
    })
    this.ro.observe(canvas)

    this.ready = new Promise<void>((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = async () => {
        try {
          if (this.disposed) throw new Error('disposed')
          t.image = img
          t.needsUpdate = true
          u.uImg.value.set(img.naturalWidth, img.naturalHeight)
          // Upload and compile now (at idle), not on the first scroll frame; off the main thread
          // where the browser can.
          r.initTexture(t)
          const parallel = r.extensions.has('KHR_parallel_shader_compile')
          for (const s of Object.values(this.scenes)) {
            if (parallel) await r.compileAsync(s, this.camera)
            else r.compile(s, this.camera)
          }
          if (this.disposed) throw new Error('disposed')
          // One frame into the (still hidden) canvas: allocates the targets and surfaces a shader
          // error now, so the cover can fall back to its crossfade.
          this.render(performance.now(), 0.4)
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

  /** Take over the page's own type and colours: the name, which is on the glass, and the page behind it. True once the name is on. */
  letter(name: HTMLElement, page: HTMLElement) {
    if (this.disposed) return false
    this.type = [name, page]
    const W = this.size.W, u = this.u
    const ground = shownAs(getComputedStyle(page.parentElement ?? page).backgroundColor), ink = shownAs(getComputedStyle(page).color)
    keep(u.uGround.value, ground)
    keep(u.uInk.value, ink)
    keep(u.uNameInk.value, shownAs(getComputedStyle(name.querySelector('h1') ?? name).color))
    const take = (root: HTMLElement, scale: number, old: Texture | null, on?: { ground: RGB; ink: RGB }) => {
      const canvas = document.createElement('canvas')
      if (!root.offsetWidth || !inkOf(root, canvas, scale, on)) return old
      const t = new Texture(canvas)
      t.format = RedFormat
      t.minFilter = LinearMipmapLinearFilter
      t.magFilter = LinearFilter
      t.generateMipmaps = true
      t.needsUpdate = true
      this.renderer.initTexture(t)
      canvas.width = canvas.height = 0 // it is on the GPU now
      old?.dispose()
      return t
    }
    this.name = take(name, W / (name.offsetWidth || 1), this.name)
    this.page = take(page, Math.min(1, W / (page.offsetWidth || 1) / 2), this.page, { ground, ink })
    u.uName.value = this.name ?? this.none
    u.uPage.value = this.page ?? this.none
    return !!this.name
  }

  /** Match the cover canvas exactly (same size, same rounding), and break the pane anew for that shape. False if nothing changed. */
  private resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    const W = Math.max(1, Math.round(this.canvas.clientWidth * dpr))
    const H = Math.max(1, Math.round(this.canvas.clientHeight * dpr))
    const flute = Math.max(14, 26 * dpr * (W / dpr > 700 ? 1.15 : 0.8)) // as FrostedPortrait's
    const shape = `${W}x${H}:${flute.toFixed(2)}`
    if (this.disposed || shape === this.shape) return false
    this.shape = shape
    this.size = { W, H, dpr }
    this.fit()
    this.build(W, H, flute)
    return true
  }

  /** The drawing buffer and the targets, at the current scale. */
  private fit() {
    const { W, H, dpr } = this.size, u = this.u
    const at = (v: Vector2, k: number, ...targets: WebGLRenderTarget[]) => {
      v.set(Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k)))
      for (const t of targets) t.setSize(v.x, v.y)
    }
    at(u.uRes.value, this.scale)
    this.renderer.setSize(u.uRes.value.x, u.uRes.value.y, false)
    at(u.uHalf.value, this.scale / 2, this.behind)
    at(u.uQuarter.value, this.scale / 4, this.frost, this.among)
    at(u.uShadeSize.value, Math.min(1, 480 / Math.max(W, H)), this.cast, this.shade)
    u.uScale.value = this.scale
    u.uDpr.value = Math.max(1, dpr * this.scale)
    this.shaded = true
  }

  /**
   * Keep the frame rate. If frames come too slowly while the glass moves, draw it smaller, by as
   * much as it takes; if that did not help, the drawing was not what held them up (a 30 Hz screen),
   * so go back and leave it. The page may just have been busy, so the next time the glass comes
   * into view it starts at full size again, once.
   */
  private keepUp(now: number, p: number) {
    const w = this.watch, dt = now - w.last, moved = p !== w.p
    if (dt > 1000 && this.scale < 1 && !w.again) {
      w.again = true
      w.before = 0
      this.scale = 1
      this.fit()
    }
    if (moved && w.moving && dt > 0 && dt < 1000) {
      w.took[w.n++] = dt
      w.sum += dt
    } else w.sum = w.n = 0
    w.last = now
    w.p = p
    w.moving = moved
    if (w.done || w.n < 5 || (w.n < w.took.length && w.sum < 400)) {
      if (w.n === w.took.length) w.sum = w.n = 0
      return
    }
    const ms = w.took.subarray(0, w.n).sort()[w.n >> 1] // the middle one: a single hiccup is not a slow machine
    w.sum = w.n = 0
    if (w.before && ms > w.before * 0.9) {
      this.scale = w.from
      w.done = true
    } else if (ms > 23 && this.scale > MIN_SCALE) {
      w.before = ms
      w.from = this.scale
      this.scale = Math.max(MIN_SCALE, this.scale * Math.min(0.85, Math.sqrt(15 / ms)))
    } else {
      w.before = 0
      return
    }
    w.moving = false // the frame after a change does not count
    this.fit()
  }

  private build(W: number, H: number, flute: number) {
    const A = W / H, w = flute / H
    const impact: [number, number] = [0, 0.5 - eyeLine(W > H)] // the eyes, where the cover keeps them
    const thickness = w * 0.24
    const f = fracture({ aspect: A, flute: w, impact, thickness, relief: w * 0.09, chips: W > H ? 320 : 180 })
    for (const g of [this.geometry, this.far]) g.dispose()
    const index = new BufferAttribute(f.index, 1)
    for (const g of [this.geometry, this.far]) g.setIndex(index)
    const give = (name: string, a: Float32Array, n: number) => {
      const b = new BufferAttribute(a, n)
      for (const g of [this.geometry, this.far]) g.setAttribute(name, b)
    }
    give('position', f.position, 3)
    give('normal', f.normal, 3)
    give('aPiece', f.piece, 2)
    give('aNear', f.near, 4)
    give('aWhen', f.when, 4)
    give('aLean', f.lean, 4)
    give('aBare', f.bare, 4)
    this.far.setDrawRange(0, f.far)
    this.data?.dispose()
    this.data = new DataTexture(f.data, TEXELS, f.rows, RGBAFormat, FloatType)
    this.data.minFilter = this.data.magFilter = NearestFilter
    this.data.needsUpdate = true
    const u = this.u
    u.uData.value = this.data
    u.uAspect.value = A
    u.uThick.value = thickness
    u.uRibWidth.value = w
    u.uFirstNear.value = f.nearRow
    u.uImpact.value.set(impact[0], impact[1])
    u.uReach.value = Math.hypot(A / 2 + Math.abs(impact[0]), 0.5 + Math.abs(impact[1]))
  }

  /** Draw the glass at progress p (0..1), with the cover's current values. */
  render(now: number, p: number) {
    if (this.disposed) return
    this.keepUp(now, p)
    const u = this.u, G = this.glass, r = this.renderer
    const t = timeAt(p)
    const k = u.uRes.value.x / this.size.W // the cover's device px → ours
    u.uMouse.value.set(G.mouse[0] * k, G.mouse[1] * k)
    u.uRadius.value = G.radius * k
    u.uSoft.value = G.soft * k
    u.uOpen.value = G.open
    u.uFlute.value = G.flute * k
    u.uFocus.value.set(G.focus[0], G.focus[1])
    u.uAnchor.value.set(G.anchor[0], G.anchor[1])
    u.uTime.value = u.uClock.value = (now - G.t0) / 1000
    u.uLight.value.set((G.mouse[0] / G.W - 0.5) * 0.5, (G.mouse[1] / G.H - 0.5) * 0.3)
    u.uT.value = t
    // Through the glass: the camera moves in a little, and the photograph with it.
    u.uCam.value = D - 0.3 * smooth(0.15, 1, p)
    u.uZoom.value = 1 + 0.05 * smooth(0.15, 1, p)
    u.uPhoto.value = 1 - smooth(0.54, 0.76, p)
    u.uShadows.value = 1 - smooth(0.74, 0.88, p)
    const come = 1 - (1 - clamp01((p - 0.62) / 0.38)) ** 3 // as the stage brings the page itself forward
    u.uPageFade.value.set(p > 0.4 ? 0.2 + 0.8 * come : 0, 0.96 + 0.04 * come)
    // At rest the name is the document's; on the first scrolled frame it is the glass's.
    u.uNameOn.value = p > 0 && this.name ? 1 : 0

    const draw = (scene: Scene, target: WebGLRenderTarget | null) => {
      r.setRenderTarget(target)
      r.render(scene, this.camera)
    }
    // The pane casts no shadow until pieces of it come away, and bends nothing until it cracks.
    const shaded = t > 0.17
    if (shaded || this.shaded) {
      this.shaded = shaded
      r.setRenderTarget(this.cast)
      r.setClearColor(HALF, 1)
      r.clear(true, false, false)
      if (shaded) draw(this.scenes.shadow, this.cast)
      draw(this.scenes.soft, this.shade)
    }
    if (t > 0.01) {
      draw(this.scenes.behind, this.behind)
      draw(this.scenes.frost, this.frost)
    }
    if (t > 0.2) {
      r.setRenderTarget(this.among)
      r.clear(false, true, false)
      draw(this.scenes.among, this.among)
    }
    r.setRenderTarget(null)
    r.setClearColor(0x000000, 0)
    r.clear(true, true, false)
    r.render(this.scenes.view, this.camera)
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    window.clearTimeout(this.later)
    this.ro.disconnect()
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    for (const x of [this.geometry, this.far, this.quad, this.data, this.none, this.name, this.page, this.cast, this.shade, this.behind, this.frost, this.among, this.texture, ...this.materials]) x?.dispose()
    this.renderer.dispose()
    if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss() // free it now: browsers keep only a few
  }
}
