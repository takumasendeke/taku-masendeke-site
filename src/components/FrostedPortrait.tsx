import { useEffect, useRef, useState } from 'react'

/**
 * Portrait behind fluted (reeded) frosted glass, rendered with a raw WebGL fragment shader.
 * The glass clears in a soft lens around the pointer; with no pointer the lens drifts
 * slowly across the face. `frost` (0–1) lets the parent add glass as the hero scrolls away.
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
uniform vec2  uMouse;    // lens centre, device px (origin bottom-left)
uniform float uRadius;   // lens radius, device px
uniform float uFrost;    // overall glass strength 0..1
uniform float uFlute;    // flute width, device px
uniform float uTime;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// object-fit: cover, anchored slightly above centre so the face stays in frame
vec2 coverUv(vec2 uv) {
  float s = max(uRes.x / uImg.x, uRes.y / uImg.y);
  vec2 size = uImg * s;
  vec2 off = (uRes - size) * vec2(0.5, 0.62);
  return (uv * uRes - off) / size;
}

vec3 tex(vec2 uv) { return texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb; }

void main() {
  vec2 px = vUv * uRes;

  // Lens: 0 inside the clear circle, 1 out in the glass.
  float d = distance(px, uMouse);
  float glass = smoothstep(uRadius * 0.45, uRadius, d) * uFrost;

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

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4)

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
    const u = { res: U('uRes'), img: U('uImg'), mouse: U('uMouse'), radius: U('uRadius'), frost: U('uFrost'), flute: U('uFlute'), time: U('uTime') }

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

    // Pointer state (CSS px relative to the canvas), smoothed toward its target.
    const target = { x: 0.5, y: 0.42, active: false, last: 0 }
    const pos = { x: 0.5, y: 0.42 }
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect()
      target.x = (e.clientX - r.left) / r.width
      target.y = (e.clientY - r.top) / r.height
      target.active = true
      target.last = performance.now()
    }
    // Listen on the window so the lens follows the pointer even over the type set across the frame.
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })

    let imgW = 1
    let imgH = 1
    let ready = false
    const start = performance.now()

    function draw(now: number) {
      const t = (now - start) / 1000
      // Idle drift: a slow figure-eight across the face when nobody is pointing.
      if (!target.active || now - target.last > 2600) {
        target.x = 0.5 + Math.sin(t * 0.35) * 0.18
        target.y = 0.4 + Math.sin(t * 0.7) * 0.08
      }
      const k = still ? 1 : 0.12
      pos.x += (target.x - pos.x) * k
      pos.y += (target.y - pos.y) * k

      const intro = still ? 1 : ease((t - 0.3) / 2.4)
      const scrollFrost = frostRef?.current ?? 0
      const base = Math.min(W, H)
      gl!.uniform2f(u.res, W, H)
      gl!.uniform2f(u.img, imgW, imgH)
      gl!.uniform2f(u.mouse, pos.x * W, (1 - pos.y) * H)
      gl!.uniform1f(u.radius, base * (0.08 + 0.3 * intro) * (1 - scrollFrost * 0.8))
      gl!.uniform1f(u.frost, Math.min(1, 0.92 + scrollFrost * 0.08))
      gl!.uniform1f(u.flute, Math.max(14, 26 * dpr * (W / dpr > 700 ? 1.15 : 0.8)))
      gl!.uniform1f(u.time, t)
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4)
    }

    let raf = 0
    let visible = true
    const loop = (now: number) => {
      if (ready) draw(now)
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
