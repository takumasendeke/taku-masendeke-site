/**
 * Capture the Life poster's still (public/media/life/poster-still.webp) from the live shader, so
 * the stand-in (reduced motion, no WebGL 2, a failed engine) is the very same picture.
 *
 * It opens the Life landing in Chromium, waits for the poster to fade in and settle, reads the
 * canvas back inside an animation frame (right after the engine has drawn it), crops it to the
 * photograph's crop as LifeHero places it (the --px/--py/--pw/--ph it sets on the landing), and
 * writes a WebP with the paper left transparent. Re-run it whenever the bake or the shader changes.
 *
 * Requirements: Playwright with its Chromium (`require('playwright')`), and the site served
 * (`npm run dev` or `npm run preview`).
 * Usage: node scripts/capture-life-still.cjs URL OUT [PX_PER_CROP_PX]
 *   node scripts/capture-life-still.cjs http://localhost:5173/#/life public/media/life/poster-still.webp 1.5
 */
const fs = require('fs')
const { chromium } = require('playwright')

const [url, out, k = '1.5'] = process.argv.slice(2)
if (!url || !out) throw new Error('usage: capture-life-still.cjs URL OUT [PX_PER_CROP_PX]')

;(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  // A big viewport, so the poster is drawn larger than the still needs.
  const page = await browser.newPage({ viewport: { width: 2000, height: 1250 }, deviceScaleFactor: 1 })
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('section[aria-labelledby="life-title"] canvas')
  await page.waitForTimeout(7000) // the fade-in and the sway's settling
  // A pointer on the page (far from the poster, and still) keeps the engine drawing every frame.
  await page.mouse.move(4, 1240)
  await page.waitForTimeout(500)
  const data = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const hero = document.querySelector('section[aria-labelledby="life-title"]')
        const canvas = hero.querySelector('canvas')
        const css = getComputedStyle(hero)
        const [x, y, w, h] = ['--px', '--py', '--pw', '--ph'].map((v) => parseFloat(css.getPropertyValue(v)))
        const tries = { n: 0 }
        const grab = () => {
          const gl = canvas.getContext('webgl2')
          const W = canvas.width, H = canvas.height, r = W / canvas.clientWidth
          const px = new Uint8Array(W * H * 4)
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
          if (!px.some((v, i) => i % 4 === 3 && v > 0)) {
            if (++tries.n < 30) return requestAnimationFrame(grab)
            return reject(new Error('the poster never drew'))
          }
          // Crop (rows come bottom-up, colours premultiplied) into a 2D canvas.
          const cx = Math.round(x * r), cy = Math.round(y * r), cw = Math.round(w * r), ch = Math.round(h * r)
          const img = new ImageData(cw, ch)
          for (let j = 0; j < ch; j++) {
            const sy = H - 1 - (cy + j)
            for (let i = 0; i < cw; i++) {
              const sx = cx + i
              const o = 4 * (j * cw + i)
              if (sx < 0 || sx >= W || sy < 0 || sy >= H) continue
              const s = 4 * (sy * W + sx), a = px[s + 3]
              if (!a) continue
              img.data[o] = Math.min(255, Math.round((px[s] * 255) / a))
              img.data[o + 1] = Math.min(255, Math.round((px[s + 1] * 255) / a))
              img.data[o + 2] = Math.min(255, Math.round((px[s + 2] * 255) / a))
              img.data[o + 3] = a
            }
          }
          const full = document.createElement('canvas')
          full.width = cw
          full.height = ch
          full.getContext('2d').putImageData(img, 0, 0)
          resolve({ cw, ch, full: full.toDataURL('image/png') })
        }
        requestAnimationFrame(grab)
      }),
  )
  // Scale to K pixels per pixel of the photograph's crop and encode, in the page.
  const poster = JSON.parse(fs.readFileSync('src/life/poster.json', 'utf8'))
  const [cropW, cropH] = poster.size
  const webp = await page.evaluate(
    async ({ src, w, h }) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const g = c.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(img, 0, 0, w, h)
      return c.toDataURL('image/webp', 0.86)
    },
    { src: data.full, w: Math.round(cropW * Number(k)), h: Math.round(cropH * Number(k)) },
  )
  fs.writeFileSync(out, Buffer.from(webp.split(',')[1], 'base64'))
  console.log('wrote', out, Math.round(cropW * Number(k)), '×', Math.round(cropH * Number(k)), 'from', data.cw, '×', data.ch)
  await browser.close()
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
