import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three'

/**
 * Dust motes: a THREE.Points field with a custom shader. Size falls off with distance,
 * each mote is a soft radial disc, and scroll velocity both stretches the motes into
 * streaks and pushes them along, so forward motion reads clearly.
 * Everything per-frame happens in uniforms: no buffer uploads after creation.
 */
export function createDust(count: number, pixelRatio: number) {
  const pos = new Float32Array(count * 3)
  const seed = new Float32Array(count)
  // A deterministic generator, so the field looks the same every visit.
  let s = 1234567
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rnd() - 0.5) * 14
    pos[i * 3 + 1] = (rnd() - 0.5) * 9 + 0.6
    pos[i * 3 + 2] = (rnd() - 0.5) * 36 - 4 // spans the camera's whole route
    seed[i] = rnd()
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(pos, 3))
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 1))

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uVel: { value: 0 }, // 0..1, smoothed scroll speed
      uTravel: { value: 0 }, // accumulated push along -z
      uSize: { value: 26 },
      uPixelRatio: { value: pixelRatio },
      uColor: { value: new Color(0xdfe4ff) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uVel, uTravel, uSize, uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      varying float vStretch;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.13 + aSeed * 40.0) * 0.18;
        p.y += sin(uTime * 0.17 + aSeed * 23.0) * 0.22;
        // drift towards the camera route, wrapping inside a 36 m deep slab
        p.z = mod(p.z + 22.0 + uTravel + uTime * 0.12, 36.0) - 22.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        vStretch = uVel;
        gl_PointSize = uSize * uPixelRatio * (0.35 + aSeed * 0.9) * (1.0 + uVel * 1.4) / max(dist, 0.1);
        // fade in from the far fog, fade out right at the lens
        vAlpha = smoothstep(26.0, 7.0, dist) * smoothstep(0.15, 1.2, dist) * (0.35 + 0.65 * aSeed);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      varying float vStretch;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        c.x *= 1.0 + vStretch * 3.0; // narrower when fast: reads as a streak
        float d = length(c);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor, a * a * vAlpha * 0.75);
      }
    `,
  })

  const points = new Points(geometry, material)
  points.frustumCulled = false

  return {
    points,
    update(time: number, vel: number, travel: number) {
      material.uniforms.uTime.value = time
      material.uniforms.uVel.value = vel
      material.uniforms.uTravel.value = travel
    },
    setPixelRatio(pr: number) {
      material.uniforms.uPixelRatio.value = pr
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
