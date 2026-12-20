/**
 * Get a downloaded or commissioned model ready for the easter egg.
 *
 *   npm run model -- <model.glb | model.gltf> [--bust] [--turn <deg>] [--tris <n>] [--smooth] [--out <file>]
 *
 * Writes public/models/character.glb. The scene paints the figure white ceramic, so the script
 * drops what it would ignore anyway (textures, UVs, vertex colours, tangents, animations,
 * cameras, lights), welds the vertices, rebuilds normals if they are missing, flat-shaded or
 * inside-out, decimates to the triangle budget and compresses with Meshopt. Then it reports
 * what it found and what to look at on stage.
 *
 *   --bust     head, neck and shoulders down to mid-chest rather than a full figure: the loader
 *              then frames it at head height instead of scaling it to 1.8 m
 *   --turn     rotate about the vertical axis, in degrees, so the face looks along +Z
 *   --tris     triangle budget (default 150000)
 *   --smooth   rebuild smooth normals even if the file's look fine
 *   --out      where to write (default public/models/character.glb)
 */
import { mkdir, stat } from 'node:fs/promises'
import { dirname, extname } from 'node:path'
import { parseArgs } from 'node:util'
import { Logger, NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, dequantize, meshopt, prune, simplify, weld } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const USAGE = `usage: npm run model -- <model.glb> [--bust] [--turn <deg>] [--tris <n>] [--smooth] [--out <file>]`
const fail = (msg) => {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

let args
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      bust: { type: 'boolean', default: false },
      turn: { type: 'string', default: '0' },
      tris: { type: 'string', default: '150000' },
      smooth: { type: 'boolean', default: false },
      out: { type: 'string', default: 'public/models/character.glb' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  })
} catch (e) {
  fail(`${e.message}\n${USAGE}`)
}
const { values: opt, positionals } = args
const input = positionals[0]
if (opt.help || !input) {
  console.log(USAGE)
  process.exit(opt.help ? 0 : 1)
}
if (!['.glb', '.gltf'].includes(extname(input).toLowerCase()))
  fail(`${input}: expected a .glb or .gltf file. Download the GLB version, or open the file in Blender and use File → Export → glTF 2.0 (.glb).`)
const budget = Number(opt.tris)
const turn = Number(opt.turn)
if (!(budget >= 1000)) fail('--tris takes a number of triangles, e.g. --tris 120000')
if (!Number.isFinite(turn)) fail('--turn takes degrees, e.g. --turn 180')

const MB = (n) => `${(n / 1048576).toFixed(1)} MB`
const num = (n) => n.toLocaleString('en-US')
const notes = [] // [mark, text]: ✓ fine · · info · ! look at this

/* ───────────── read ───────────── */

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
})
let doc
try {
  doc = await io.read(input)
} catch (e) {
  fail(`could not read ${input}: ${e.message}`)
}
doc.setLogger(new Logger(Logger.Verbosity.WARN))
const root = doc.getRoot()
const scene = root.getDefaultScene() ?? root.listScenes()[0]
if (!scene) fail('the file has no scene')

const TRIANGLES = 4
function countTris() {
  let n = 0
  scene.traverse((node) => {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      if (prim.getMode() !== TRIANGLES) continue
      n += (prim.getIndices() ?? prim.getAttribute('POSITION')).getCount() / 3
    }
  })
  return Math.round(n)
}
const trisIn = countTris()
if (trisIn === 0) fail('no triangle meshes in the file (points, lines or an empty scene)')
const bytesIn = extname(input).toLowerCase() === '.glb' ? (await stat(input)).size : 0

/* ───────────── drop what the ceramic scene ignores ───────────── */

const textures = root.listTextures()
const texBytes = textures.reduce((s, t) => s + (t.getImage()?.byteLength ?? 0), 0)
for (const t of textures) t.dispose()
const anims = root.listAnimations()
for (const a of anims) a.dispose()
const cameras = root.listCameras()
for (const c of cameras) c.dispose()
let lights = 0
for (const ext of root.listExtensionsUsed()) {
  if (ext.extensionName === 'KHR_lights_punctual') {
    lights = ext.listProperties().length
    ext.dispose()
  }
  // Decoded on read; dropping the extension writes plain geometry (re-compressed with Meshopt below).
  if (ext.extensionName === 'KHR_draco_mesh_compression') ext.dispose()
}
// One plain material: the loader swaps in the ceramic anyway, and an unlit one would let prune() drop the normals.
const plain = doc.createMaterial('ceramic')
for (const m of root.listMaterials()) if (m !== plain) m.dispose()
const DROP = /^(TEXCOORD_\d+|COLOR_\d+|TANGENT)$/
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    prim.setMaterial(plain)
    for (const s of prim.listSemantics()) if (DROP.test(s)) prim.setAttribute(s, null)
    for (const target of prim.listTargets()) for (const s of target.listSemantics()) if (DROP.test(s)) target.setAttribute(s, null)
  }
}
const dropped = [
  textures.length && `${textures.length} texture${textures.length > 1 ? 's' : ''} (${MB(texBytes)})`,
  anims.length && `${anims.length} animation${anims.length > 1 ? 's' : ''}`,
  cameras.length && `${cameras.length} camera${cameras.length > 1 ? 's' : ''}`,
  lights && `${lights} light${lights > 1 ? 's' : ''}`,
].filter(Boolean)
if (dropped.length) notes.push(['·', `dropped ${dropped.join(', ')}: the scene paints the figure white and does not play animations`])

await doc.transform(dequantize(), weld())

/* ───────────── normals and winding ───────────── */

const prims = () => root.listMeshes().flatMap((m) => m.listPrimitives()).filter((p) => p.getMode() === TRIANGLES)
const v = [0, 0, 0]
const posKey = (pos, i) => {
  pos.getElement(i, v)
  return `${v[0]},${v[1]},${v[2]}`
}

/** Flat-shaded exports repeat every corner once per face, each with its face's normal: weld cannot merge them. */
function looksFlat(prim) {
  const pos = prim.getAttribute('POSITION')
  const seen = new Set()
  for (let i = 0; i < pos.getCount(); i++) seen.add(posKey(pos, i))
  return pos.getCount() / seen.size > 2
}

/**
 * Winding check. `fill`: signed volume over bounding-box volume (≈ +0.2…0.5 for a figure wound
 * outward, negative inside out; taken about the box centre, so an open neck or base barely moves it).
 * `mixed`: share of edges walked the same way twice, which consistent winding never does.
 */
function winding(prim) {
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices()
  const lo = pos.getMin([0, 0, 0]), hi = pos.getMax([0, 0, 0])
  const o = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2)
  const box = Math.max(1e-12, (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]))
  const ids = new Map(), id = new Uint32Array(pos.getCount())
  for (let i = 0; i < pos.getCount(); i++) {
    const k = posKey(pos, i)
    if (!ids.has(k)) ids.set(k, ids.size)
    id[i] = ids.get(k)
  }
  const n = idx ? idx.getCount() : pos.getCount(), N = ids.size
  const edges = new Set(), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]
  let vol = 0, twice = 0
  for (let t = 0; t < n; t += 3) {
    const i0 = idx ? idx.getScalar(t) : t, i1 = idx ? idx.getScalar(t + 1) : t + 1, i2 = idx ? idx.getScalar(t + 2) : t + 2
    pos.getElement(i0, a)
    pos.getElement(i1, b)
    pos.getElement(i2, c)
    for (let k = 0; k < 3; k++) {
      a[k] -= o[k]
      b[k] -= o[k]
      c[k] -= o[k]
    }
    vol += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])
    for (const [p, q] of [[id[i0], id[i1]], [id[i1], id[i2]], [id[i2], id[i0]]]) {
      const e = p * N + q
      if (edges.has(e)) twice++
      else edges.add(e)
    }
  }
  return { fill: vol / 6 / box, mixed: twice / Math.max(1, n) }
}

/** Reverse every triangle (inside-out exports). */
function flip(prim) {
  const idx = prim.getIndices()
  for (let t = 0; t < idx.getCount(); t += 3) {
    const b = idx.getScalar(t + 1)
    idx.setScalar(t + 1, idx.getScalar(t + 2))
    idx.setScalar(t + 2, b)
  }
}

/** Smooth, area-weighted vertex normals from the (welded) triangles. */
function smoothNormals(prim) {
  const pos = prim.getAttribute('POSITION'), idx = prim.getIndices(), count = pos.getCount()
  const nrm = new Float32Array(count * 3), a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]
  for (let t = 0; t < idx.getCount(); t += 3) {
    const i0 = idx.getScalar(t), i1 = idx.getScalar(t + 1), i2 = idx.getScalar(t + 2)
    pos.getElement(i0, a)
    pos.getElement(i1, b)
    pos.getElement(i2, c)
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2]
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx // length = 2 × area
    for (const i of [i0, i1, i2]) {
      nrm[3 * i] += x
      nrm[3 * i + 1] += y
      nrm[3 * i + 2] += z
    }
  }
  for (let i = 0; i < count; i++) {
    const l = Math.hypot(nrm[3 * i], nrm[3 * i + 1], nrm[3 * i + 2])
    if (l === 0) nrm[3 * i + 1] = 1 // degenerate corner: any unit vector beats a NaN in the shader
    else for (let k = 0; k < 3; k++) nrm[3 * i + k] /= l
  }
  prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(nrm).setBuffer(pos.getBuffer()))
}

const missing = prims().filter((p) => !p.getAttribute('NORMAL'))
const flat = prims().filter((p) => p.getAttribute('NORMAL') && looksFlat(p))

// Winding, judged in world space (a mirrored node flips it, and three flips it back when drawing).
const meshNodes = []
scene.traverse((n) => {
  if (n.getMesh()) meshNodes.push(n)
})
const flipped = new Set(), checked = new Set()
let mixed = false
for (const node of meshNodes) {
  const m = node.getWorldMatrix()
  const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[1] * (m[4] * m[10] - m[6] * m[8]) + m[2] * (m[4] * m[9] - m[5] * m[8])
  for (const prim of node.getMesh().listPrimitives()) {
    if (prim.getMode() !== TRIANGLES || !prim.getIndices() || checked.has(prim)) continue // a mesh shared by two nodes: once
    checked.add(prim)
    const w = winding(prim)
    if (w.mixed > 0.02) mixed = true // can't tell inside from out: leave it, and say so
    else if (w.fill * Math.sign(det) < -0.02) {
      flip(prim)
      flipped.add(prim)
    }
  }
}
const inverted = flipped.size

const rebuild = new Set(opt.smooth ? prims() : [...missing, ...flat, ...flipped])
if (rebuild.size) {
  for (const p of rebuild) p.setAttribute('NORMAL', null)
  await doc.transform(weld()) // corners that only differed by their normal now merge
  for (const p of rebuild) if (p.getMode() === TRIANGLES) smoothNormals(p)
}
if (inverted) notes.push(['!', `${inverted} part${inverted > 1 ? 's were' : ' was'} inside out (faces wound inward): flipped, with new normals`])
if (missing.length) notes.push(['·', 'the file had no normals: built smooth ones'])
if (flat.length) notes.push(['!', 'normals were flat-shaded (faceted under the rim light): rebuilt smooth'])
else if (opt.smooth) notes.push(['·', 'rebuilt smooth normals (--smooth)'])
if (!missing.length && !flat.length && !inverted && !opt.smooth) notes.push(['✓', 'normals present and smooth'])
if (mixed) notes.push(['!', 'winding is mixed (some faces point inward): look for dark or missing patches; fix in Blender with Mesh → Normals → Recalculate Outside'])
else if (!inverted) notes.push(['✓', 'faces wind outward'])

/* ───────────── budget ───────────── */

const trisWelded = countTris()
if (trisWelded > budget) {
  // Index-count ratio; the 1% error cap stops it from melting the hair if the budget cannot be met.
  await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: budget / trisWelded, error: 0.01 }))
}
const trisOut = countTris()
if (trisOut < trisWelded) notes.push(['!', `decimated ${num(trisWelded)} → ${num(trisOut)} triangles: check the hair ridges still catch the light (raise --tris if they melt)`])
if (trisOut > budget * 1.02) notes.push(['!', `still ${num(trisOut)} triangles: the simplifier stopped at its error cap; lower the detail at export`])

/* ───────────── orientation, rig, kind ───────────── */

if (turn % 360 !== 0) {
  const r = (turn * Math.PI) / 360
  const pivot = doc.createNode('turn').setRotation([0, Math.sin(r), 0, Math.cos(r)])
  for (const child of scene.listChildren()) {
    scene.removeChild(child)
    pivot.addChild(child)
  }
  scene.addChild(pivot)
  notes.push(['·', `turned ${turn}° about the vertical axis`])
}
const { min, max } = getBounds(scene)
const size = [0, 1, 2].map((i) => max[i] - min[i])
if (size[2] > size[1]) notes.push(['!', 'the model is deeper than it is tall: it may lie on its back (a Z-up export). Stand it up in Blender (rotate X by −90°, apply) and re-run'])
else notes.push(['✓', 'upright (Y is up)'])

const joints = new Set(root.listSkins().flatMap((s) => s.listJoints()))
let head = null, neck = null, torso = null
scene.traverse((n) => {
  if (!joints.has(n)) return
  const name = n.getName()
  if (!head && /head/i.test(name)) head = name
  if (!neck && /neck/i.test(name)) neck = name
  if (!torso && /spine|chest/i.test(name)) torso = name
})
head ??= neck
if (!joints.size) notes.push(['·', 'no rig: the figure turns as one piece (fine)'])
else if (head || torso) notes.push(['✓', `rig: ${joints.size} bones; the head follows the pointer via "${head ?? '—'}", the torso via "${torso ?? '—'}"`])
else notes.push(['·', `rig: ${joints.size} bones, none named head/neck/spine/chest: the figure turns as one piece`])

const extras = { ...scene.getExtras() }
if (opt.bust) extras.characterKind = 'bust'
else delete extras.characterKind
scene.setExtras(extras)

/* ───────────── write ───────────── */

await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await mkdir(dirname(opt.out), { recursive: true })
await io.write(opt.out, doc)
const bytesOut = (await stat(opt.out)).size
if (bytesOut > 4 * 1048576) notes.push(['!', `${MB(bytesOut)} is heavy for a hidden extra: try --tris ${Math.round(budget * 0.6)}`])

console.log(`\n${opt.out}  ←  ${input}${opt.bust ? '  (bust)' : ''}`)
console.log(`  in   ${bytesIn ? MB(bytesIn).padStart(8) : '       ?'}  ·  ${num(trisIn)} triangles`)
console.log(`  out  ${MB(bytesOut).padStart(8)}  ·  ${num(trisOut)} triangles  ·  Meshopt`)
for (const [mark, text] of notes) console.log(`  ${mark} ${text}`)
console.log(`\nLook at it: npm run dev, open the site, scroll past "Let's talk" and keep pushing.`)
console.log(`Facing away? Re-run with --turn 180. Happy? Commit ${opt.out}.\n`)
