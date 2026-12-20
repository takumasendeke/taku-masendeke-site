let gl2: boolean | null = null

/**
 * Whether WebGL 2 is available. Probed once per page; the probe's context is released at
 * once, so repeated visits to either landing never pile up contexts (browsers cap them).
 */
export function webgl2() {
  if (gl2 === null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      gl2 = !!gl
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      gl2 = false
    }
  }
  return gl2
}

/**
 * Releases a canvas's WebGL context once the canvas has left the page. Deferred, because
 * StrictMode's rehearsal unmount (development only) keeps the canvas and runs the effect again
 * on it, and a lost context would leave it blank.
 */
export function releaseWhenDetached(canvas: HTMLCanvasElement, gl: WebGLRenderingContext | WebGL2RenderingContext) {
  window.setTimeout(() => {
    if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext()
  }, 0)
}
