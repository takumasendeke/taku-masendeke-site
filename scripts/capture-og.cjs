/**
 * Capture the link previews (1200×630), each from the top of its page, without the header, the
 * hints and the buttons. Rendered at twice the size and scaled down, so the picture stays crisp.
 *
 *  - public/og.jpg, the home page: the point cloud with the pointer resting on the face to light
 *    it, the name, the title and the corner labels
 *  - public/og-worldview.jpg, Worldview: the poster once its dye has spilled, the title and the
 *    corner labels
 *  - public/og-<id>.jpg, an RF project: its title and tools, its drawing, and whose it is
 *
 *   npm run dev -- --port 5179        (in another terminal)
 *   node scripts/capture-og.cjs http://localhost:5179/ public/og.jpg
 *   node scripts/capture-og.cjs http://localhost:5179/worldview/ public/og-worldview.jpg
 *   node scripts/capture-og.cjs http://localhost:5179/projects/yagi-array/ public/og-yagi-array.jpg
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
  await p.addStyleTag({ content: 'header.fixed { display: none !important }' })
  await p.waitForSelector('canvas, article h1')
  if (await p.locator('article h1').count()) {
    // A project. The summary would be too small to read here (the card carries it as text), and the
    // way back to the others gives its place to the owner's name.
    await p.addStyleTag({ content: 'article h1 { font-size: 86px !important } article h1 + p { display: none !important }' })
    await p.evaluate(async () => {
      await document.fonts.ready
      const head = document.querySelector('article header')
      const back = head.querySelector('a')
      const name = document.createElement('p')
      name.className = 'label'
      name.textContent = document.querySelector('meta[name="author"]').content
      back.replaceWith(name)
      document.querySelector('article').style.paddingTop = `${(innerHeight - head.offsetHeight) / 2}px`
    })
    await p.waitForTimeout(2500)
  } else if (await p.locator('#worldview-title').count()) {
    // The dye takes 7 s to spill, longer without a GPU. The pills are controls: no use in a still.
    await p.waitForTimeout(16000)
    await p.addStyleTag({ content: '[aria-labelledby="worldview-title"] ul { visibility: hidden !important }' })
  } else {
    // The title stays, its buttons go.
    await p.addStyleTag({ content: '#cover p.serif + div { display: none !important }' })
    // The light follows the pointer: rest it between the eyes (the crosshairs mark eye level).
    const eye = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#cover')).getPropertyValue('--eye')) || innerHeight * 0.46)
    for (let i = 0; i <= 30; i++) {
      await p.mouse.move(W * (0.3 + 0.23 * (i / 30)), eye - 10 + 6 * Math.sin(i / 4))
      await p.waitForTimeout(60)
    }
    await p.waitForTimeout(4500) // the dots settle, the light stays on the face
  }
  // An instruction to move the pointer means nothing in a still: hide the hint and its scroll line.
  await p.evaluate(() => {
    const hint = [...document.querySelectorAll('.label')].find((e) => /light the scan|stir the colours/i.test(e.textContent ?? ''))
    if (hint?.parentElement) hint.parentElement.style.visibility = 'hidden'
  })
  const raw = path.join(os.tmpdir(), `og-raw-${process.pid}.png`)
  await p.screenshot({ path: raw })
  await b.close()
  execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open(${JSON.stringify(raw)}).convert('RGB').resize((${W}, ${H}), Image.LANCZOS)
im.save(${JSON.stringify(out)}, quality=88, optimize=True, progressive=True)
`])
  console.log('wrote', out)
})()
