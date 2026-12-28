import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createClearcoatPaintNodeMaterial } from '../shaders/tslMaterials'

// Generate a soft radial contact shadow texture once and share it across vehicles.
let cachedShadowTexture = null
function getContactShadowTexture() {
  if (cachedShadowTexture) return cachedShadowTexture
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  ctx.clearRect(0, 0, 256, 512)
  const grad = ctx.createRadialGradient(128, 256, 40, 128, 256, 220)
  grad.addColorStop(0, 'rgba(10, 15, 28, 0.58)')
  grad.addColorStop(0.52, 'rgba(10, 15, 28, 0.34)')
  grad.addColorStop(0.82, 'rgba(10, 15, 28, 0.1)')
  grad.addColorStop(1, 'rgba(10, 15, 28, 0)')

  ctx.save()
  ctx.scale(0.68, 1)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 380, 512)
  ctx.restore()

  cachedShadowTexture = new THREE.CanvasTexture(canvas)
  return cachedShadowTexture
}

// Build a smooth sculpted lower body shell from a rounded side profile.
function createBodyGeometry(length, width, height, isSuv) {
  const halfL = length / 2
  const s = new THREE.Shape()
  // Profile in XY: X = along vehicle length (-halfL rear to +halfL front), Y = vertical
  s.moveTo(-halfL + 0.16, 0.0)
  s.lineTo(halfL - 0.2, 0.0)
  // Front bumper curve upward to hood nose
  s.quadraticCurveTo(halfL + 0.02, 0.06, halfL - 0.02, height * 0.58)
  s.quadraticCurveTo(halfL - 0.08, height * 0.88, halfL - 0.45, height * 0.94)
  // Hood line
  s.lineTo(halfL - 1.38, height)
  // Beltline toward rear
  s.lineTo(-halfL + 0.35, height + (isSuv ? 0.05 : 0.06))
  // Rear deck & bumper curve
  s.quadraticCurveTo(-halfL + 0.02, height + 0.02, -halfL, height * 0.58)
  s.quadraticCurveTo(-halfL - 0.02, 0.1, -halfL + 0.16, 0.0)
  s.closePath()

  const depth = width - 0.14
  const geom = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 10,
  })
  // Rotate so X -> +Z (forward), Z -> -X (width centered)
  geom.rotateY(-Math.PI / 2)
  geom.translate(depth / 2, 0, 0)
  geom.computeVertexNormals()
  return geom
}

// Build a smooth sculpted cabin/glasshouse extrusion.
function createCabinGeometry(cabinLength, width, cabinHeight, isSuv) {
  const halfL = cabinLength / 2
  const s = new THREE.Shape()
  if (isSuv) {
    s.moveTo(-halfL, 0)
    s.quadraticCurveTo(-halfL + 0.12, cabinHeight * 0.85, -halfL + 0.36, cabinHeight)
    s.lineTo(halfL - 0.68, cabinHeight)
    s.quadraticCurveTo(halfL - 0.46, cabinHeight * 0.94, halfL - 0.06, 0.06)
    s.lineTo(halfL, 0)
  } else {
    s.moveTo(-halfL, 0)
    s.quadraticCurveTo(-halfL + 0.42, cabinHeight * 0.78, -halfL + 0.82, cabinHeight)
    s.lineTo(halfL - 0.92, cabinHeight)
    s.quadraticCurveTo(halfL - 0.58, cabinHeight * 0.92, halfL - 0.08, 0.06)
    s.lineTo(halfL, 0)
  }
  s.closePath()

  const depth = width - 0.36
  const geom = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.05,
    bevelSegments: 4,
    curveSegments: 10,
  })
  geom.rotateY(-Math.PI / 2)
  geom.translate(depth / 2, 0, 0)
  geom.computeVertexNormals()
  return geom
}

// Reusable procedural electric vehicle geometry.
// Local origin is at ground center (y = 0); forward direction is +Z.
export default function Vehicle({
  position = [0, 0, 0],
  rotation = 0,
  color = '#f4f6f9',
  isEgo = false,
  variant = 'sedan',
  steerAngle = 0,
  wheelSpin = 0,
  gear = 'P',
  braking = false,
  parkedComplete = false,
  isSimActive = false,
  isDusk = false,
}) {
  const sensorRef = useRef(null)
  const isSuv = variant === 'suv'
  const length = isSuv ? 4.55 : 4.48
  const width = isSuv ? 1.92 : 1.88
  const wheelRadius = isSuv ? 0.36 : 0.33
  const wheelWidth = 0.24
  const wheelBase = isSuv ? 2.75 : 2.72
  const trackHalf = width / 2 - 0.12
  const bodyBaseY = wheelRadius - 0.06
  const bodyHeight = isSuv ? 0.62 : 0.52
  const cabinHeight = isSuv ? 0.58 : 0.48
  const cabinLength = isSuv ? 2.65 : 2.48
  const cabinOffsetZ = isSuv ? -0.18 : -0.12

  useFrame((_, delta) => {
    if (sensorRef.current && isEgo && isSimActive && !parkedComplete) {
      sensorRef.current.rotation.y += delta * 5.0
    }
  })

  const shadowTex = useMemo(() => getContactShadowTexture(), [])
  const bodyGeometry = useMemo(
    () => createBodyGeometry(length, width, bodyHeight, isSuv),
    [length, width, bodyHeight, isSuv]
  )
  const cabinGeometry = useMemo(
    () => createCabinGeometry(cabinLength, width, cabinHeight, isSuv),
    [cabinLength, width, cabinHeight, isSuv]
  )

  const wheelDefs = [
    { pos: [-trackHalf, wheelRadius, wheelBase / 2], front: true, side: -1 },
    { pos: [trackHalf, wheelRadius, wheelBase / 2], front: true, side: 1 },
    { pos: [-trackHalf, wheelRadius, -wheelBase / 2], front: false, side: -1 },
    { pos: [trackHalf, wheelRadius, -wheelBase / 2], front: false, side: 1 },
  ]

  const paintMaterial = useMemo(
    () => createClearcoatPaintNodeMaterial(color, isEgo),
    [color, isEgo]
  )

  const isReversing = isEgo && gear === 'R'
  const statusAccentColor = parkedComplete ? '#10b981' : '#38bdf8'
  const statusEmissive = parkedComplete ? '#059669' : '#0ea5e9'
  const caliperColor = isEgo ? statusAccentColor : '#64748b'

  // 5-spoke rotation angles for realistic alloy rims
  const spokeAngles = [0, 1, 2, 3, 4].map((i) => (i * Math.PI * 2) / 5)

  return (
    <group position={[position[0], position[1], position[2]]} rotation={[0, rotation, 0]}>
      {/* Soft radial contact shadow under vehicle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 0]}>
        <planeGeometry args={[width + 0.85, length + 0.75]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>

      {/* Lower dark aero skirt / undertray */}
      <mesh position={[0, bodyBaseY + 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[width - 0.16, 0.12, length - 0.42]} />
        <meshStandardMaterial color="#14181f" roughness={0.75} metalness={0.2} />
      </mesh>

      {/* Sculpted main body shell */}
      <mesh
        geometry={bodyGeometry}
        material={paintMaterial}
        position={[0, bodyBaseY, 0]}
        castShadow
        receiveShadow
      />

      {/* Subtle dark wheel-well arches so tires look recessed */}
      {wheelDefs.map(({ pos: [wx, wy, wz], side }, idx) => (
        <mesh
          key={`well-${idx}`}
          position={[wx - side * 0.04, wy + 0.06, wz]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <cylinderGeometry args={[wheelRadius + 0.085, wheelRadius + 0.085, wheelWidth + 0.12, 20]} />
          <meshStandardMaterial color="#0b0f14" roughness={0.95} />
        </mesh>
      ))}

      {/* Sculpted cabin & panoramic glasshouse */}
      <group position={[0, bodyBaseY + bodyHeight - 0.04, cabinOffsetZ]}>
        {/* Dark tinted glass volume */}
        <mesh geometry={cabinGeometry} castShadow receiveShadow>
          <meshPhysicalMaterial
            color="#0b1220"
            metalness={0.18}
            roughness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.03}
            reflectivity={1}
          />
        </mesh>

        {/* Subtle painted roof arch panel */}
        <mesh
          position={[0, cabinHeight + 0.055, isSuv ? -0.14 : -0.06]}
          material={paintMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[width - 0.42, 0.035, isSuv ? 1.52 : 0.92]} />
        </mesh>

        {/* Panoramic glass roof inset */}
        <mesh position={[0, cabinHeight + 0.072, isSuv ? -0.14 : -0.06]}>
          <boxGeometry args={[width - 0.56, 0.015, isSuv ? 1.15 : 0.72]} />
          <meshPhysicalMaterial
            color="#0f172a"
            metalness={0.35}
            roughness={0.04}
            clearcoat={1}
          />
        </mesh>

        {/* Side pillar trims (B-pillar gloss black divider) */}
        {[-1, 1].map((side) => (
          <mesh
            key={`bp-${side}`}
            position={[side * (width / 2 - 0.16), cabinHeight * 0.48, -0.06]}
            rotation={[0, 0, side * 0.24]}
          >
            <boxGeometry args={[0.025, cabinHeight * 0.9, 0.09]} />
            <meshStandardMaterial color="#111827" roughness={0.2} metalness={0.6} />
          </mesh>
        ))}

        {/* SUV subtle roof rails */}
        {isSuv &&
          [-1, 1].map((side) => (
            <mesh
              key={`rail-${side}`}
              position={[side * (width / 2 - 0.28), cabinHeight + 0.095, -0.18]}
              castShadow
            >
              <boxGeometry args={[0.04, 0.045, 1.48]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.25} />
            </mesh>
          ))}
      </group>

      {/* Flush door handles */}
      {[-1, 1].map((side) => (
        <group key={`handles-${side}`}>
          <mesh position={[side * (width / 2 + 0.002), bodyBaseY + bodyHeight - 0.14, 0.15]}>
            <boxGeometry args={[0.015, 0.032, 0.19]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[side * (width / 2 + 0.002), bodyBaseY + bodyHeight - 0.12, -0.78]}>
            <boxGeometry args={[0.015, 0.032, 0.19]} />
            <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
          </mesh>
        </group>
      ))}

      {/* Sculpted side mirrors with dark stalk & reflective glass */}
      {[-1, 1].map((side) => (
        <group key={`mirror-${side}`} position={[side * (width / 2), bodyBaseY + bodyHeight + 0.05, 0.62]}>
          <mesh position={[side * 0.06, -0.02, 0]}>
            <boxGeometry args={[0.12, 0.04, 0.09]} />
            <meshStandardMaterial color="#111827" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[side * 0.13, 0.02, -0.02]} material={paintMaterial} castShadow>
            <boxGeometry args={[0.16, 0.085, 0.2]} />
          </mesh>
          {/* Mirror glass facing rear */}
          <mesh position={[side * 0.13, 0.02, -0.125]}>
            <planeGeometry args={[0.13, 0.065]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.05} side={2} />
          </mesh>
        </group>
      ))}

      {/* Front bumper lower air intake grille */}
      <mesh position={[0, bodyBaseY + 0.14, length / 2 + 0.004]}>
        <boxGeometry args={[width - 0.52, 0.15, 0.03]} />
        <meshStandardMaterial color="#0f172a" roughness={0.65} metalness={0.3} />
      </mesh>

      {/* Recessed headlamp housings with twin LED projectors */}
      {[-1, 1].map((side) => (
        <group key={`hl-${side}`} position={[side * (width / 2 - 0.31), bodyBaseY + bodyHeight - 0.17, length / 2 - 0.02]}>
          <mesh>
            <boxGeometry args={[0.42, 0.1, 0.04]} />
            <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
          </mesh>
          {/* Outer projector */}
          <mesh position={[side * 0.09, 0, 0.022]}>
            <boxGeometry args={[0.11, 0.048, 0.015]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#e0f2fe"
              emissiveIntensity={isEgo ? 3.0 : 0.7}
            />
          </mesh>
          {/* Inner projector */}
          <mesh position={[-side * 0.06, 0, 0.022]}>
            <boxGeometry args={[0.09, 0.042, 0.015]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive="#e0f2fe"
              emissiveIntensity={isEgo ? 2.4 : 0.5}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle headlight illumination beam pool onto asphalt at dusk */}
      {isEgo && isDusk && (
        <pointLight
          position={[0, 0.72, length / 2 + 1.4]}
          intensity={9}
          distance={11}
          decay={2}
          color="#e0f2fe"
        />
      )}

      {/* Full-width front LED DRL signature bar */}
      <mesh position={[0, bodyBaseY + bodyHeight - 0.135, length / 2 + 0.012]}>
        <boxGeometry args={[width - 0.28, 0.032, 0.02]} />
        <meshStandardMaterial
          color="#f8fafc"
          emissive="#bae6fd"
          emissiveIntensity={isEgo ? 2.4 : 0.45}
          roughness={0.12}
        />
      </mesh>

      {/* Autonomous cyan/emerald indicator strip on Ego EV front fascia */}
      {isEgo && (
        <mesh position={[0, bodyBaseY + 0.14, length / 2 + 0.022]}>
          <boxGeometry args={[width - 0.88, 0.028, 0.015]} />
          <meshStandardMaterial
            color={statusAccentColor}
            emissive={statusEmissive}
            emissiveIntensity={2.3}
            roughness={0.2}
          />
        </mesh>
      )}

      {/* Rear dark diffuser */}
      <mesh position={[0, bodyBaseY + 0.11, -length / 2 - 0.005]}>
        <boxGeometry args={[width - 0.42, 0.15, 0.035]} />
        <meshStandardMaterial color="#111827" roughness={0.65} metalness={0.3} />
      </mesh>

      {/* Rear full-width LED tail / brake light bar */}
      <mesh position={[0, bodyBaseY + bodyHeight - 0.14, -length / 2 - 0.018]}>
        <boxGeometry args={[width - 0.2, 0.068, 0.025]} />
        <meshStandardMaterial
          color="#dc2626"
          emissive="#ef4444"
          emissiveIntensity={isEgo ? (braking ? 3.5 : 1.7) : 0.55}
          roughness={0.18}
        />
      </mesh>

      {/* Reverse gear indicator lights */}
      {isReversing &&
        [-0.56, 0.56].map((rx) => (
          <mesh key={rx} position={[rx, bodyBaseY + bodyHeight - 0.23, -length / 2 - 0.02]}>
            <boxGeometry args={[0.26, 0.048, 0.02]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#f8fafc"
              emissiveIntensity={3.0}
              roughness={0.1}
            />
          </mesh>
        ))}

      {/* License plates with dark frame */}
      <group position={[0, bodyBaseY + 0.23, -length / 2 - 0.016]}>
        <mesh>
          <boxGeometry args={[0.56, 0.15, 0.015]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, -0.008]}>
          <boxGeometry args={[0.5, 0.115, 0.01]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
        </mesh>
      </group>
      <group position={[0, bodyBaseY + 0.18, length / 2 + 0.022]}>
        <mesh>
          <boxGeometry args={[0.5, 0.13, 0.012]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.007]}>
          <boxGeometry args={[0.45, 0.1, 0.008]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
        </mesh>
      </group>

      {/* Refined roof LiDAR sensor dome for autonomous EV */}
      {isEgo && (
        <group position={[0, bodyBaseY + bodyHeight + cabinHeight + 0.045, -0.16]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.14, 0.19, 0.075, 28]} />
            <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.25} />
          </mesh>
          <group ref={sensorRef}>
            {/* Optical glass ring */}
            <mesh position={[0, 0.055, 0]}>
              <cylinderGeometry args={[0.115, 0.115, 0.045, 28]} />
              <meshStandardMaterial
                color="#0f172a"
                metalness={0.4}
                roughness={0.08}
                emissive={statusEmissive}
                emissiveIntensity={0.9}
              />
            </mesh>
            {/* Glowing status crown */}
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.1, 0.1, 0.015, 28]} />
              <meshStandardMaterial
                color={statusAccentColor}
                emissive={statusEmissive}
                emissiveIntensity={2.0}
              />
            </mesh>
            {/* Spinning beam reference dot */}
            <mesh position={[0, 0.055, 0.116]}>
              <boxGeometry args={[0.032, 0.025, 0.016]} />
              <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={2.4} />
            </mesh>
          </group>
        </group>
      )}

      {/* Four realistic wheels: tire sidewall, recessed brake rotor, caliper, 5-spoke alloy rim */}
      {wheelDefs.map(({ pos: [wx, wy, wz], front, side }, idx) => (
        <group
          key={idx}
          position={[wx, wy, wz]}
          rotation={[0, front && isEgo ? steerAngle : 0, 0]}
        >
          {/* Non-rotating brake caliper inside wheel */}
          <mesh position={[side * 0.03, 0.09, front ? -0.11 : 0.11]}>
            <boxGeometry args={[0.06, 0.12, 0.08]} />
            <meshStandardMaterial color={caliperColor} metalness={0.45} roughness={0.35} />
          </mesh>

          <group rotation={[isEgo ? wheelSpin : 0, 0, 0]}>
            {/* Main rubber tire */}
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 28]} />
              <meshStandardMaterial color="#181b21" roughness={0.86} metalness={0.05} />
            </mesh>
            {/* Outer rounded tire shoulder torus */}
            <mesh position={[side * (wheelWidth / 2 - 0.02), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[wheelRadius - 0.035, 0.038, 10, 28]} />
              <meshStandardMaterial color="#1c2026" roughness={0.82} />
            </mesh>
            {/* Dark brake rotor disc */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[wheelRadius * 0.56, wheelRadius * 0.56, wheelWidth + 0.008, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.4} />
            </mesh>
            {/* Outer alloy barrel lip */}
            <mesh position={[side * (wheelWidth / 2 + 0.002), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[wheelRadius * 0.68, 0.022, 8, 24]} />
              <meshStandardMaterial color="#dbe4ee" metalness={0.92} roughness={0.18} />
            </mesh>
            {/* 5-spoke metallic alloy rim */}
            {spokeAngles.map((ang, sIdx) => (
              <mesh
                key={sIdx}
                position={[side * (wheelWidth / 2 + 0.006), 0, 0]}
                rotation={[ang, 0, 0]}
              >
                <boxGeometry args={[0.028, wheelRadius * 0.66, 0.048]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
            ))}
            {/* Center hub cap */}
            <mesh position={[side * (wheelWidth / 2 + 0.01), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[wheelRadius * 0.18, wheelRadius * 0.18, 0.026, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
            </mesh>
            <mesh position={[side * (wheelWidth / 2 + 0.022), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[wheelRadius * 0.075, wheelRadius * 0.075, 0.012, 12]} />
              <meshStandardMaterial color={isEgo ? statusAccentColor : '#e2e8f0'} metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}
