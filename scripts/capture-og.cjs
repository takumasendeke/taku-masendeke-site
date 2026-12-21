/**
 * Capture the link preview (public/og.jpg, 1200×630) from the Engineer landing, the home page: the
 * point cloud with the pointer resting on the face to light it, the name and the corner labels,
 * without the header. Rendered at twice the size and scaled down, so the dots stay crisp.
 *
 *   npm run dev -- --port 5179        (in another terminal)
 *   node scripts/capture-og.cjs http://localhost:5179/ public/og.jpg
 *
 * Needs Playwright with Chromium, and Python 3 with Pillow (to scale and save it as a JPEG
 * without metadata).
 */
const { chromium } = require('playwright')
const { execFileSync } = require('child_process')
const os = require('os')
const path = require('path')

const [url = 'http://localhost:5179/', out = 'public/og.jpg'] = process.argv.slice(2)
const W = 1200, H = 630

;(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  await p.goto(url, { waitUntil: 'load' })
  await p.addStyleTag({ content: 'header { display: none !important } [data-cursor-disc], .cursor { display: none !important }' })
  await p.waitForSelector('canvas')
  // The light follows the pointer: rest it between the eyes (the crosshairs mark eye level).
  const eye = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#cover')).getPropertyValue('--eye')) || innerHeight * 0.46)
  for (let i = 0; i <= 30; i++) {
    await p.mouse.move(W * (0.3 + 0.23 * (i / 30)), eye - 10 + 6 * Math.sin(i / 4))
    await p.waitForTimeout(60)
  }
  await p.waitForTimeout(4500) // the dots settle, the light stays on the face
  // An instruction to move the pointer means nothing in a still: hide the hint and its scroll line.
  await p.evaluate(() => {
    const hint = [...document.querySelectorAll('#cover .label')].find((e) => /light the scan/i.test(e.textContent ?? ''))
    if (hint?.parentElement) hint.parentElement.style.visibility = 'hidden'
  })
  const raw = path.join(os.tmpdir(), 'og-raw.png')
  await p.screenshot({ path: raw })
  await b.close()
  execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open(${JSON.stringify(raw)}).convert('RGB').resize((${W}, ${H}), Image.LANCZOS)
im.save(${JSON.stringify(out)}, quality=88, optimize=True, progressive=True)
`])
  console.log('wrote', out)
})()
