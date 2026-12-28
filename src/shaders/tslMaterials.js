import {
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
} from 'three/webgpu'
import {
  Fn,
  abs,
  atan,
  clamp,
  color,
  dot,
  float,
  floor,
  fract,
  length,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  smoothstep,
  time,
  uv,
  vec2,
} from 'three/tsl'

// Deterministic 2D hash in TSL (runs identically on WebGPU WGSL and WebGL2 GLSL)
const hash21 = Fn(([p]) => {
  const h = fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453123))
  return h
})

// Smooth 2D value noise in TSL
const valueNoise = Fn(([p]) => {
  const i = floor(p)
  const f = fract(p)
  const u = f.mul(f).mul(float(3.0).sub(f.mul(2.0)))

  const a = hash21(i)
  const b = hash21(i.add(vec2(1.0, 0.0)))
  const c = hash21(i.add(vec2(0.0, 1.0)))
  const d = hash21(i.add(vec2(1.0, 1.0)))

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y)
})

// Procedural multi-scale asphalt material driven by world-space TSL noise.
// Produces crisp aggregate grain at any zoom level, subtle damp sheen patches,
// and faint tire-track darkening down the driving lane.
export function createAsphaltNodeMaterial() {
  const material = new MeshStandardNodeMaterial()

  const worldXZ = positionWorld.xz

  // Multi-octave asphalt aggregate noise
  const coarse = valueNoise(worldXZ.mul(0.32))
  const medium = valueNoise(worldXZ.mul(1.8))
  const fine = hash21(floor(worldXZ.mul(22.0)))

  // Damp/weathered patch mask
  const patchMask = smoothstep(float(0.58), float(0.82), coarse)

  // Subtle tire-wear darkening along central driving aisle (z ≈ ±0.9, inside lot x)
  const inAisleX = smoothstep(float(11.2), float(8.0), abs(worldXZ.x))
  const leftTrack = smoothstep(float(0.62), float(0.08), abs(worldXZ.y.sub(0.9)))
  const rightTrack = smoothstep(float(0.62), float(0.08), abs(worldXZ.y.add(0.9)))
  const tireWear = clamp(leftTrack.add(rightTrack), float(0.0), float(1.0)).mul(inAisleX)

  // Base slate-charcoal asphalt color blended with fine mineral speckle
  const dryColor = color('#343b46')
  const lightGrain = color('#4d5664')
  const darkDamp = color('#1e232b')

  const grained = mix(dryColor, lightGrain, medium.mul(0.35).add(fine.mul(0.28)))
  const withPatches = mix(grained, darkDamp, patchMask.mul(0.42))
  const finalColor = mix(withPatches, color('#1a1f26'), tireWear.mul(0.26))

  material.colorNode = finalColor
  // Matte dry aggregate (0.93) dipping subtly on damp/tire-worn patches (0.46)
  material.roughnessNode = clamp(
    float(0.93).sub(patchMask.mul(0.36)).sub(tireWear.mul(0.18)).add(fine.mul(0.06)),
    float(0.42),
    float(0.97)
  )
  material.metalnessNode = float(0.06)

  return material
}

// Automotive metallic clearcoat paint with TSL Fresnel pearlescent sky reflection.
// Ensures rich metallic depth identically under WebGPU and WebGL2 without relying
// on WebGL-only CubeRenderTarget environments.
export function createClearcoatPaintNodeMaterial(hexColor, isEgo = false) {
  const material = new MeshPhysicalNodeMaterial()

  const base = color(hexColor)
  // View-dependent Fresnel term (brighter on glancing curves)
  const ndotv = clamp(dot(normalView, positionViewDirection), float(0.0), float(1.0))
  const fresnel = pow(float(1.0).sub(ndotv), float(isEgo ? 2.6 : 3.0))

  // Cool sky-blue sheen on ego EV, subtle soft studio highlight on parked vehicles
  const sheenColor = isEgo ? color('#dbeeff') : color('#cfdbe8')
  const paintColor = mix(base, sheenColor, fresnel.mul(isEgo ? 0.34 : 0.24))

  material.colorNode = paintColor
  material.metalness = isEgo ? 0.38 : 0.56
  material.roughness = isEgo ? 0.18 : 0.24
  material.clearcoat = 1.0
  material.clearcoatRoughness = 0.08

  return material
}

// Animated GPU trajectory ribbon material with flowing directional energy pulses
// along uv().x toward the destination bay.
export function createTrajectoryNodeMaterial(hexColor, baseOpacity = 0.9) {
  const material = new MeshBasicNodeMaterial()
  material.transparent = true
  material.depthWrite = false

  const base = color(hexColor)
  const bright = color('#ffffff')

  // Traveling wave along the tube length (uv().x goes 0 -> 1 along curve)
  const wave = sin(uv().x.mul(36.0).sub(time.mul(5.2))).mul(0.5).add(0.5)
  const pulse = smoothstep(float(0.55), float(0.98), wave)

  material.colorNode = mix(base, bright, pulse.mul(0.58))
  material.opacityNode = float(baseOpacity).mul(float(0.72).add(pulse.mul(0.28)))

  return material
}

// GPU-computed radial sensor/LiDAR sweep field driven by TSL `time` and `uv()`.
export function createSensorFieldNodeMaterial() {
  const material = new MeshBasicNodeMaterial()
  material.transparent = true
  material.depthWrite = false

  const centered = uv().sub(vec2(0.5, 0.5)).mul(2.0) // -1..1
  const dist = length(centered)
  const angle = atan(centered.y, centered.x) // -PI..PI

  // Smooth rotating radar sweep arc
  const sweepAngle = angle.add(time.mul(1.8))
  const sweep = pow(sin(sweepAngle).mul(0.5).add(0.5), float(7.0))

  // Concentric range rings
  const ring1 = smoothstep(float(0.03), float(0.0), abs(dist.sub(0.36)))
  const ring2 = smoothstep(float(0.025), float(0.0), abs(dist.sub(0.68)))
  const ring3 = smoothstep(float(0.028), float(0.0), abs(dist.sub(0.97)))
  const rings = clamp(ring1.add(ring2).add(ring3), float(0.0), float(1.0))

  // Soft edge mask inside unit circle
  const inside = smoothstep(float(1.0), float(0.95), dist)
  const radialFade = float(1.0).sub(smoothstep(float(0.1), float(1.0), dist)).mul(0.32)

  const baseColor = color('#38bdf8')
  const highlight = color('#bae6fd')

  material.colorNode = mix(baseColor, highlight, rings.mul(0.65).add(sweep.mul(0.45)))
  material.opacityNode = clamp(
    inside.mul(radialFade.mul(0.35).add(sweep.mul(0.18)).add(rings.mul(0.32))),
    float(0.0),
    float(0.75)
  )

  return material
}
