import { useEffect, useRef, useState } from 'react'

/**
 * Portrait behind fluted (reeded) frosted glass, rendered with a raw WebGL fragment shader.
 * A small soft clear circle follows the pointer while it moves (wider when it moves fast);
 * when the pointer rests the glass frosts over entirely. `frostRef` (0–1) lets the parent
 * add glass as the hero scrolls away.
 *
 * Falls back to a plain <img> when WebGL is unavailable, and renders a single still frame
 * when the user prefers reduced motion.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2  uRes;      // canvas size, device px
uniform vec2  uImg;      // image size, px
uniform vec2  uMouse;    // circle centre, device px (origin bottom-left)
uniform float uRadius;   // clear circle radius, device px
uniform float uSoft;     // edge softness, device px
uniform float uFrost;    // overall glass strength 0..1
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

void main() {
  vec2 px = vUv * uRes;

  // Clear window: a soft circle, 0 inside it, 1 out in the glass.
  float sd = length(px - uMouse) - uRadius;
  float glass = smoothstep(-uSoft, uSoft, sd) * uFrost;

  // Each flute is a vertical cylinder lens: it compresses and shifts the image
  // across its width, so neighbouring flutes repeat offset slices of the portrait.
  float f = fract(px.x / uFlute);
  float lens = f - 0.5;
  float col = floor(px.x / uFlute);
  float shift = lens * uFlute * 2.4 + sin(col * 1.7 + uTime * 0.25) * uFlute * 0.15;
  vec2 disp = vec2(shift, 0.0) * glass;

  // Frost: small blur along the flute, wider vertically (sandblasted look).
  float blur = 7.0 * glass;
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

  gl_FragColor = vec4(c, 1.0);
}`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
  return s
}

export function FrostedPortrait({ src, alt, frostRef, className = '' }: { src: string; alt: string; frostRef?: React.RefObject<number>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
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
    const u = { res: U('uRes'), img: U('uImg'), mouse: U('uMouse'), radius: U('uRadius'), soft: U('uSoft'), frost: U('uFrost'), flute: U('uFlute'), time: U('uTime'), focus: U('uFocus'), anchor: U('uAnchor') }

    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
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
      if (still) draw(performance.now())
    })
    ro.observe(cv)

    // The clear circle follows the pointer while it moves over the cover. When the pointer
    // rests (or leaves, or a touch ends) the circle closes and the glass frosts over entirely.
    const EYES = { x: 0.497, y: 0.43 } // in the photo, used to keep the face in frame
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

    let imgW = 1
    let openness = 0
    let imgH = 1
    let ready = false
    const start = performance.now()

    function draw(now: number) {
      const t = (now - start) / 1000
      const k = still ? 1 : 0.14
      pos.x += (target.x - pos.x) * k
      pos.y += (target.y - pos.y) * k
      const want = !still && now - lastMove < IDLE_MS ? 1 : 0
      openness += (want - openness) * (want ? 0.16 : 0.07)
      speed *= 0.92
      const boost = Math.min(1, Math.max(0, (speed - 1.1) / 3.4))
      grow += (boost - grow) * (boost > grow ? 0.25 : 0.05)

      const scrollFrost = frostRef?.current ?? 0
      const open = openness * (1 - scrollFrost)
      const base = Math.min(W, H)
      gl!.uniform2f(u.res, W, H)
      gl!.uniform2f(u.img, imgW, imgH)
      gl!.uniform2f(u.focus, EYES.x, 1 - EYES.y)
      gl!.uniform2f(u.anchor, 0.5, 1 - (W > H ? 0.46 : 0.42))
      gl!.uniform2f(u.mouse, pos.x * W, (1 - pos.y) * H)
      gl!.uniform1f(u.radius, base * (0.09 + 0.14 * grow * grow) * open)
      gl!.uniform1f(u.soft, base * (0.045 + 0.03 * grow))
      gl!.uniform1f(u.frost, 1)
      gl!.uniform1f(u.flute, Math.max(14, 26 * dpr * (W / dpr > 700 ? 1.15 : 0.8)))
      gl!.uniform1f(u.time, t)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    }

    let raf = 0
    let visible = true
    const loop = (now: number) => {
      // Fully frosted once the sheet has covered most of the cover: nothing changes, so stop drawing.
      if (ready && (frostRef?.current ?? 0) < 1) draw(now)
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
      imgW = img.naturalWidth
      imgH = img.naturalHeight
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      ready = true
      cv.dataset.ready = 'true'
      if (still) draw(performance.now())
    }
    img.onerror = () => setFailed(true)
    img.src = src

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
    }
  }, [src, frostRef])

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {failed ? (
        <img src={src} alt={alt} className="h-full w-full object-cover object-[50%_38%]" />
      ) : (
        <>
          <canvas ref={canvas} aria-hidden className="block h-full w-full touch-pan-y opacity-0 transition-opacity duration-[1.6s] data-[ready=true]:opacity-100" />
          <span className="sr-only" role="img" aria-label={alt} />
        </>
      )}
    </div>
  )
}
