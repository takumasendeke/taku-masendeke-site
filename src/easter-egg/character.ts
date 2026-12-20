/**
 * Character loading and the ceramic material.
 *
 * ── Model-authoring spec for `public/models/character.glb` ────────────────────────────
 *  • Subject: a male figure as a drifting sculpture: bust or full body. Athletic
 *    proportions (broad shoulders, defined but not bulky; ~1.8 m tall in scene units = metres).
 *  • Pose: relaxed zero-g float: arms loosely away from the body, elbows soft, knees
 *    slightly bent, head level or tipped a few degrees. No hard contact poses.
 *  • Hair: 4C hair with a LOW TAPER FADE: very short along the temples and the nape,
 *    blending up into a sponged / twisted textured crown (coils ~8–12 mm, crown volume
 *    ~25–35 mm). Model the twists as real geometry (sculpted micro-ridges), not as a
 *    texture: the scene uses a raking rim light and the ridges must catch it.
 *  • Finish: one material, pure white sculptural ceramic. No albedo/normal/roughness
 *    maps are needed, and any that ship are discarded on load (see `applyCeramic`).
 *  • Topology: watertight, consistent outward winding, smooth vertex normals exported
 *    (the loader keeps the file's normals; it only computes them if missing).
 *  • Rig (optional): if present, name the bones so `Head` (or `Neck`) and `Spine*` / `Chest`
 *    match /head/i, /neck/i and /spine|chest/i: the pointer parallax turns them. Mixamo-style
 *    names (mixamorig:Head, mixamorig:Spine) match. Plain nodes are never turned.
 *  • Bust instead: head, neck and shoulders down to mid-chest. It is framed at head height
 *    (0.65 m tall, top at y 0.9, where the full figure's head sits) instead of scaled to 1.8 m;
 *    the file says so in its scene extras (`characterKind: 'bust'`, written by `--bust`).
 *  • Size budget: ≤ 150k triangles, < 4 MB. Origin anywhere: the loader re-centres and scales.
 *
 * TODO(asset): run the download through `npm run model -- <file.glb> [--bust] [--turn 180]`
 * (scripts/prepare-character.mjs). It writes public/models/character.glb with textures, UVs,
 * animations, cameras and lights dropped, normals rebuilt if missing, flat or inside out,
 * decimated to the budget and Meshopt-compressed (Draco files load too), and reports the rig
 * names it found. Then look at it on stage:
 *  [ ] smooth under the rim light: no faceting on the cheeks/shoulders (re-run with --smooth)
 *  [ ] faces the camera: looks along +Z (re-run with --turn 180 if you see the back of the head)
 *  [ ] hair ridges still catch the light after decimation (raise --tris if they melt)
 *  [ ] no holes or dark patches from behind (the material is FrontSide)
 *  [ ] the licence allows a publicly downloadable file: anyone can fetch /models/character.glb
 * ───────────────────────────────────────────────────────────────────────────────────────
 */
import {
  Box3,
  type Bone,
  type Camera,
  type Light,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Object3D,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export type CharacterParts = { head: Object3D | null; torso: Object3D | null }
export type LoadedCharacter = {
  object: Group
  parts: CharacterParts
  source: 'glb' | 'fallback'
  dispose: () => void
}

const HEIGHT = 1.8 // metres
const BUST_HEIGHT = 0.65 // head to mid-chest
const BUST_TOP = 0.9 // top of the hair, as on the full figure (head centre ≈ 0.75, where the camera looks)

/** Pure matte ceramic. Sheen + IOR stand in for subsurface; no transmission (keeps depth sorting and cost sane). */
export function makeCeramic(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: 0xf5f5f5,
    roughness: 0.72,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
    sheen: 0.35,
    sheenRoughness: 0.8,
    sheenColor: 0xffffff,
    ior: 1.45,
    specularIntensity: 0.6,
  })
}

function disposeMaterial(m: Material) {
  for (const v of Object.values(m)) if (v instanceof Texture) v.dispose()
  m.dispose()
}

/** Replace every mesh material with the shared ceramic, disposing what it replaces. Normals are kept. */
export function applyCeramic(root: Object3D, ceramic: MeshPhysicalMaterial) {
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    const old = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of old) if (m && m !== ceramic) disposeMaterial(m)
    mesh.material = ceramic
    const g = mesh.geometry as BufferGeometry
    if (!g.getAttribute('normal')) g.computeVertexNormals() // only when the file has none
    mesh.castShadow = false
    mesh.receiveShadow = false
  })
}

/**
 * Full figure: 1.8 m with the origin at the centre of mass (roughly the pelvis), for floating.
 * Bust: 0.65 m with the top of the head where the full figure's would be.
 */
function normalise(root: Object3D, bust: boolean) {
  root.updateMatrixWorld(true) // bones first: a skinned mesh's bounds come from its posed joints
  const box = new Box3().setFromObject(root)
  const size = box.getSize(new Vector3())
  root.scale.multiplyScalar((bust ? BUST_HEIGHT : HEIGHT) / Math.max(1e-6, size.y))
  root.updateMatrixWorld(true)
  box.setFromObject(root)
  const c = box.getCenter(new Vector3())
  root.position.sub(new Vector3(c.x, bust ? box.max.y - BUST_TOP : box.min.y + HEIGHT * 0.55, c.z))
}

function disposeTree(root: Object3D, keep?: Material) {
  root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    mesh.geometry.dispose()
    const ms = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of ms) if (m !== keep) disposeMaterial(m)
  })
}

/** Try the authored model; fall back to the procedural figure if it is missing or fails to parse. */
export async function loadCharacter(url: string, ceramic: MeshPhysicalMaterial): Promise<LoadedCharacter> {
  const draco = new DRACOLoader() // three ships the decoder; Vite emits it as an asset, fetched only for Draco files
  const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder)
  try {
    const gltf = await loader.loadAsync(url)
    const inner = gltf.scene
    // Lights or cameras exported with the model would join this scene's own: drop them.
    const strays: Object3D[] = []
    inner.traverse((o) => {
      if ((o as Light).isLight || (o as Camera).isCamera) strays.push(o)
    })
    for (const o of strays) o.removeFromParent()
    applyCeramic(inner, ceramic)
    normalise(inner, inner.userData.characterKind === 'bust')
    const object = new Group()
    object.add(inner)
    // Only bones turn about their joint; a plain node's pivot can sit anywhere (often at the feet).
    let head: Object3D | null = null, neck: Object3D | null = null, torso: Object3D | null = null
    inner.traverse((o) => {
      if (!(o as Bone).isBone) return
      if (!head && /head/i.test(o.name)) head = o
      if (!neck && /neck/i.test(o.name)) neck = o
      if (!torso && /spine|chest/i.test(o.name)) torso = o
    })
    return { object, parts: { head: head ?? neck, torso }, source: 'glb', dispose: () => disposeTree(object, ceramic) }
  } catch {
    const { object, parts } = buildFallback(ceramic)
    return { object, parts, source: 'fallback', dispose: () => disposeTree(object, ceramic) }
  } finally {
    draco.dispose()
  }
}

/* ───────────────────────── procedural fallback figure ───────────────────────── */

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** A limb segment hanging down from its pivot (the joint at the top). */
function limb(r: number, len: number, mat: Material) {
  const g = new CapsuleGeometry(r, len, 8, 20)
  g.translate(0, -(len / 2 + r * 0.6), 0)
  return new Mesh(g, mat)
}

/**
 * Hair cap: the top of a sphere, displaced outward. Below the hairline it sinks inside the
 * skull (that shapes the hairline); just above it the hair is a few millimetres long (the
 * low taper fade at the temples and nape), growing into a sponged, twisted crown whose
 * coils are real geometry so they catch the rim light.
 */
function hairGeometry(r: number) {
  const g = new SphereGeometry(r, 160, 96, 0, Math.PI * 2, 0, Math.PI * 0.66)
  const p = g.getAttribute('position')
  const n = new Vector3()
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i).normalize()
    const a = Math.atan2(n.x, n.z) // 0 = face forward, ±π = nape
    const h = n.y
    // Hairline height round the head: high at the front, notched at the temples, low at the nape.
    const hl = 0.08 + 0.36 * Math.cos(a) + 0.12 * Math.exp(-(((Math.abs(a) - 0.85) / 0.25) ** 2))
    const fade = smoothstep(hl, hl + 0.32, h) // 0 at the hairline → 1 on the crown
    // Sponge twists: two interfering wave fields, sharpened into separate coils.
    const w1 = Math.sin(19 * a + 4 * Math.sin(11 * h))
    const w2 = Math.sin(27 * h + 3.5 * Math.sin(13 * a))
    const coil = Math.pow(0.5 + 0.5 * w1 * w2, 2.2)
    // Continuous everywhere: sunk below the hairline, a skin-close fade just above it, full crown higher up.
    const edge = smoothstep(hl - 0.08, hl + 0.02, h)
    const len = -0.012 + edge * 0.0135 + fade * 0.026 + fade * fade * 0.012 * coil
    p.setXYZ(i, n.x * (r + len), n.y * (r + len), n.z * (r + len))
  }
  g.computeVertexNormals()
  return g
}

export function buildFallback(mat: MeshPhysicalMaterial): { object: Group; parts: CharacterParts } {
  const root = new Group()
  root.name = 'fallback-humanoid'

  // Torso: a lathe profile (waist → chest → shoulders), flattened front to back.
  const profile = [[0.001, -0.14], [0.15, -0.12], [0.165, 0], [0.145, 0.12], [0.16, 0.24], [0.195, 0.36], [0.205, 0.44], [0.13, 0.5], [0.065, 0.53], [0.001, 0.54]].map(([x, y]) => new Vector2(x, y))
  const torso = new Mesh(new LatheGeometry(profile, 48), mat)
  torso.scale.set(1, 1, 0.62)
  torso.name = 'torso'
  root.add(torso)

  const neck = new Mesh(new CylinderGeometry(0.052, 0.064, 0.14, 24), mat)
  neck.position.y = 0.58
  root.add(neck)

  // Head, pivoting at the top of the neck.
  const head = new Group()
  head.name = 'head'
  head.position.y = 0.64
  root.add(head)
  const skullScale = new Vector3(0.9, 1.08, 1)
  const skull = new Mesh(new SphereGeometry(0.11, 64, 48), mat)
  skull.scale.copy(skullScale)
  skull.position.y = 0.11
  head.add(skull)
  const jaw = new Mesh(new SphereGeometry(0.085, 48, 32), mat)
  jaw.scale.set(0.92, 0.82, 1)
  jaw.position.set(0, 0.05, 0.022)
  head.add(jaw)
  const nose = new Mesh(new SphereGeometry(0.02, 24, 16), mat)
  nose.scale.set(0.8, 1.1, 1)
  nose.position.set(0, 0.095, 0.1)
  head.add(nose)
  for (const s of [-1, 1]) {
    const ear = new Mesh(new SphereGeometry(0.024, 20, 16), mat)
    ear.scale.set(0.45, 1, 0.8)
    ear.position.set(s * 0.1, 0.1, -0.005)
    head.add(ear)
  }
  const hair = new Mesh(hairGeometry(0.112), mat)
  hair.name = 'hair'
  hair.scale.copy(skullScale)
  hair.position.y = 0.11
  head.add(hair)

  // Arms: loose, away from the body, elbows soft.
  for (const s of [-1, 1]) {
    const shoulder = new Group()
    shoulder.position.set(s * 0.215, 0.44, 0)
    shoulder.rotation.set(-0.25, 0, s * 0.5)
    root.add(shoulder)
    const upper = limb(0.046, 0.22, mat)
    shoulder.add(upper)
    const elbow = new Group()
    elbow.position.y = -0.3
    elbow.rotation.set(-0.55, 0, -s * 0.12)
    shoulder.add(elbow)
    elbow.add(limb(0.04, 0.2, mat))
    const hand = new Mesh(new SphereGeometry(0.045, 24, 16), mat)
    hand.scale.set(0.7, 1.2, 0.45)
    hand.position.y = -0.31
    elbow.add(hand)
  }

  // Legs: knees drawn up a little, as if floating.
  for (const s of [-1, 1]) {
    const hip = new Group()
    hip.position.set(s * 0.09, -0.1, 0)
    hip.rotation.set(0.4, 0, s * 0.07)
    root.add(hip)
    hip.add(limb(0.072, 0.3, mat))
    const knee = new Group()
    knee.position.y = -0.42
    knee.rotation.x = -0.75
    hip.add(knee)
    knee.add(limb(0.056, 0.3, mat))
    const foot = new Mesh(new CapsuleGeometry(0.042, 0.13, 6, 16), mat)
    foot.rotation.x = Math.PI / 2 - 0.3
    foot.position.set(0, -0.43, 0.05)
    knee.add(foot)
  }

  return { object: root, parts: { head, torso } }
}
