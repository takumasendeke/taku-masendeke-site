import { useEffect, useRef, useState } from 'react'
import { createGlassState, EYES, eyeLine, GLASS_GLSL, type GlassState } from '../cover/glass'
import { reportBroken } from '../lib/media'
import { releaseWhenDetached } from '../lib/webgl'
import { Photo } from './Photo'

/**
 * Portrait behind fluted (reeded) frosted glass, rendered with a raw WebGL fragment shader.
 * A small soft clear circle follows the pointer while it moves (wider when it moves fast);
 * when the pointer rests the glass frosts over entirely.
 *
 * `state` (a ref) is shared with the cover's shatter (src/cover/glass.ts): this component writes the
 * values it draws with into it every frame, and reads `frost` (0–1: the stage closing the circle
 * as the visitor scrolls) and `hold` (the breaking glass is on its own canvas, so skip drawing).
 *
 * Falls back to a plain <img> when WebGL is unavailable, and renders a single still frame
 * when the user prefers reduced motion.
 */

const VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

// The glass at each pixel centre (gl_FragCoord is exact, where an interpolated coordinate can
// differ by an ulp between rasterisers): the shatter draws the same pixels the same way.
const FRAG = `
precision highp float;
${GLASS_GLSL}
void main() {
  gl_FragColor = vec4(glassColor(gl_FragCoord.xy), 1.0);
}`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
  return s
}

export function FrostedPortrait({ src, alt, state: shared, className = '' }: { src: string; alt: string; state?: React.RefObject<GlassState>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    const S = shared?.current ?? createGlassState()
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false })
    if (!gl) {
      setFailed(true)
      return
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    let prog: WebGLProgram
    try {
      prog = gl.createProgram()!
      gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link')
    } catch {
      setFailed(true)
      return
    }
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const aPos = gl.getAttribLocation(prog, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(prog, n)
    const u = { res: U('uRes'), img: U('uImg'), mouse: U('uMouse'), radius: U('uRadius'), soft: U('uSoft'), open: U('uOpen'), flute: U('uFlute'), time: U('uTime'), focus: U('uFocus'), anchor: U('uAnchor') }

    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    // No colour-profile conversion on upload: the shatter's Three.js texture uploads raw bytes too.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    for (const [p, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) gl.texParameteri(gl.TEXTURE_2D, p, v)

    let dpr = 1
    let W = 1
    let H = 1
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2)
      W = Math.max(1, Math.round(cv.clientWidth * dpr))
      H = Math.max(1, Math.round(cv.clientHeight * dpr))
      cv.width = W
      cv.height = H
      gl.viewport(0, 0, W, H)
    }
    resize()
    const ro = new ResizeObserver(() => {
      resize()
      if (still) frame(performance.now())
    })
    ro.observe(cv)

    // The clear circle follows the pointer while it moves over the cover. When the pointer
    // rests (or leaves, or a touch ends) the circle closes and the glass frosts over entirely.
    const target = { x: 0.5, y: 0.45 }
    const pos = { ...target }
    let lastMove = -1e9
    const IDLE_MS = 1300
    // Pointer speed in CSS px per ms, smoothed: a quick flick widens the circle, a slow move keeps it small.
    let speed = 0
    let last = { x: 0, y: 0, t: 0 }
    let grow = 0
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = (e.clientY - r.top) / r.height
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1
      if (inside && (e.pointerType === 'mouse' || e.type === 'pointerdown' || e.buttons)) {
        const now = performance.now()
        if (now - lastMove > IDLE_MS) Object.assign(pos, { x, y }) // reopen where the pointer is
        else {
          const dt = Math.max(8, now - last.t)
          const v = Math.hypot(e.clientX - last.x, e.clientY - last.y) / dt
          speed = Math.max(speed * 0.7, v)
        }
        last = { x: e.clientX, y: e.clientY, t: now }
        target.x = x
        target.y = y
        lastMove = performance.now()
      } else if (e.pointerType === 'mouse') lastMove = -1e9
    }
    const onLeave = () => (lastMove = -1e9)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)

    let openness = 0
    let ready = false
    let gone = false

    /** Advance the pointer circle and publish this frame's uniforms to the shared state. */
    function step(now: number) {
      const k = still ? 1 : 0.14
      pos.x += (target.x - pos.x) * k
      pos.y += (target.y - pos.y) * k
      const want = !still && now - lastMove < IDLE_MS ? 1 : 0
      openness += (want - openness) * (want ? 0.16 : 0.07)
      speed *= 0.92
      const boost = Math.min(1, Math.max(0, (speed - 1.1) / 3.4))
      grow += (boost - grow) * (boost > grow ? 0.25 : 0.05)

      const open = openness * (1 - Math.min(1, S.frost))
      const base = Math.min(W, H)
      S.W = W
      S.H = H
      S.dpr = dpr
      S.focus = [EYES.x, 1 - EYES.y]
      S.anchor = [0.5, 1 - eyeLine(W > H)]
      S.mouse = [pos.x * W, (1 - pos.y) * H]
      S.radius = base * (0.23 + 0.12 * grow * grow) * open
      S.soft = base * (0.06 + 0.03 * grow)
      S.open = open
      S.flute = Math.max(14, 26 * dpr * (W / dpr > 700 ? 1.15 : 0.8))
    }

    function render(now: number) {
      gl!.uniform2f(u.res, S.W, S.H)
      gl!.uniform2f(u.img, S.imgW, S.imgH)
      gl!.uniform2f(u.focus, S.focus[0], S.focus[1])
      gl!.uniform2f(u.anchor, S.anchor[0], S.anchor[1])
      gl!.uniform2f(u.mouse, S.mouse[0], S.mouse[1])
      gl!.uniform1f(u.radius, S.radius)
      gl!.uniform1f(u.soft, S.soft)
      gl!.uniform1f(u.open, S.open)
      gl!.uniform1f(u.flute, S.flute)
      gl!.uniform1f(u.time, (now - S.t0) / 1000)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    }

    function frame(now: number) {
      step(now)
      if (ready) render(now)
    }

    let raf = 0
    let visible = true
    const loop = (now: number) => {
      step(now)
      // Fully frosted (the stage has closed the circle), or the other canvas is showing the glass:
      // nothing here needs drawing.
      if (ready && S.frost < 1 && !S.hold) render(now)
      if (visible && !still) raf = requestAnimationFrame(loop)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible && !still) raf = requestAnimationFrame(loop)
    })
    io.observe(cv)

    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (gone) return
      S.imgW = img.naturalWidth
      S.imgH = img.naturalHeight
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      ready = true
      cv.dataset.ready = 'true'
      if (still) frame(performance.now())
    }
    img.onerror = () => {
      reportBroken(img, 'cover texture')
      setFailed(true)
    }
    img.src = src

    return () => {
      gone = true
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      releaseWhenDetached(cv, gl) // the context itself, once the cover has really gone
    }
  }, [src, shared])

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {failed ? (
        <Photo path={src} alt={alt} loading="eager" className="h-full w-full object-cover object-[50%_38%]" />
      ) : (
        <>
          <canvas ref={canvas} aria-hidden className="block h-full w-full touch-pan-y opacity-0 transition-opacity duration-[1.6s] data-[ready=true]:opacity-100" />
          <span className="sr-only" role="img" aria-label={alt} />
        </>
      )}
    </div>
  )
}
