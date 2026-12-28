import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LOT_CONFIG } from '../simulation/parkingLayout'

function createLabelTexture(label, stateColor) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  ctx.clearRect(0, 0, 256, 256)
  ctx.font = '800 84px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = stateColor
  ctx.fillText(label, 128, 128)

  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  return texture
}

export default function ParkingSpace({
  space,
  isSelected = false,
  isParkedHere = false,
  canSelect = false,
  onSelect,
}) {
  const { bayWidth, bayLength, lineWidth } = LOT_CONFIG
  const isNorth = space.row === 'north'
  const [hovered, setHovered] = useState(false)
  const glowRef = useRef(null)

  const labelColor = space.occupied
    ? 'rgba(255, 255, 255, 0.3)'
    : isParkedHere
    ? 'rgba(110, 231, 183, 0.95)'
    : isSelected
    ? 'rgba(125, 211, 252, 0.98)'
    : 'rgba(235, 245, 255, 0.85)'

  const labelTexture = useMemo(
    () => createLabelTexture(space.id, labelColor),
    [space.id, labelColor]
  )

  useFrame(({ clock }) => {
    if (glowRef.current && (isSelected || isParkedHere)) {
      const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.2)
      glowRef.current.opacity = isParkedHere ? 0.24 + pulse * 0.1 : 0.18 + pulse * 0.12
    }
  })

  const halfW = bayWidth / 2
  const halfL = bayLength / 2
  const backZ = isNorth ? -halfL + lineWidth / 2 : halfL - lineWidth / 2
  const labelZ = isNorth ? halfL - 0.95 : -halfL + 0.95
  const stopZ = isNorth ? -halfL + 0.9 : halfL - 0.9

  const lineColor = isParkedHere
    ? '#34d399'
    : isSelected
    ? '#38bdf8'
    : hovered && canSelect && space.available
    ? '#7dd3fc'
    : '#f1f5f9'

  const fillColor = space.occupied
    ? '#3a424d'
    : isParkedHere
    ? '#10b981'
    : isSelected
    ? '#0ea5e9'
    : hovered && canSelect
    ? '#38bdf8'
    : '#1f3b4a'

  const fillOpacity = space.occupied
    ? 0.14
    : isParkedHere
    ? 0.28
    : isSelected
    ? 0.24
    : hovered && canSelect
    ? 0.22
    : 0.2

  const interactive = canSelect && space.available

  return (
    <group
      position={[space.x, 0.008, space.z]}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        onSelect?.(space.id)
      }}
      onPointerOver={(e) => {
        if (!interactive) return
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      {/* Tinted ground fill */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
        <planeGeometry args={[bayWidth - lineWidth, bayLength - lineWidth]} />
        <meshStandardMaterial
          ref={glowRef}
          color={fillColor}
          transparent
          opacity={fillOpacity}
          roughness={0.9}
        />
      </mesh>

      {/* Left painted stripe */}
      <mesh position={[-halfW, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[lineWidth, bayLength]} />
        <meshStandardMaterial
          color={lineColor}
          emissive={isParkedHere ? '#059669' : isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isParkedHere || isSelected ? 0.55 : 0}
          roughness={0.65}
        />
      </mesh>

      {/* Right painted stripe */}
      <mesh position={[halfW, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[lineWidth, bayLength]} />
        <meshStandardMaterial
          color={lineColor}
          emissive={isParkedHere ? '#059669' : isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isParkedHere || isSelected ? 0.55 : 0}
          roughness={0.65}
        />
      </mesh>

      {/* Back painted stripe */}
      <mesh position={[0, 0, backZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[bayWidth + lineWidth, lineWidth]} />
        <meshStandardMaterial
          color={lineColor}
          emissive={isParkedHere ? '#059669' : isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isParkedHere || isSelected ? 0.55 : 0}
          roughness={0.65}
        />
      </mesh>

      {/* Entrance status bar */}
      <mesh
        position={[0, 0, isNorth ? halfL - 0.12 : -halfL + 0.12]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[isSelected || isParkedHere ? bayWidth - 0.25 : 0.45, lineWidth]} />
        <meshStandardMaterial
          color={space.occupied ? '#94a3b8' : isParkedHere ? '#34d399' : '#38bdf8'}
          emissive={isParkedHere ? '#059669' : isSelected ? '#0284c7' : '#000000'}
          emissiveIntensity={isParkedHere || isSelected ? 0.9 : 0}
          roughness={0.5}
          transparent
          opacity={space.occupied ? 0.45 : isSelected || isParkedHere ? 0.95 : 0.72}
        />
      </mesh>

      {/* Bay ID stencil */}
      <mesh
        position={[0, 0.002, labelZ]}
        rotation={[-Math.PI / 2, 0, isNorth ? 0 : Math.PI]}
      >
        <planeGeometry args={[0.95, 0.95]} />
        <meshStandardMaterial map={labelTexture} transparent depthWrite={false} roughness={0.85} />
      </mesh>

      {/* Concrete wheel stop bumper with dual yellow safety reflectors */}
      <group position={[0, 0.055, stopZ]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.68, 0.11, 0.18]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} metalness={0.05} />
        </mesh>
        {[-0.56, 0.56].map((rx) => (
          <mesh
            key={rx}
            position={[rx, 0.058, isNorth ? 0.01 : -0.01]}
          >
            <boxGeometry args={[0.24, 0.016, 0.12]} />
            <meshStandardMaterial
              color="#fbbf24"
              emissive="#f59e0b"
              emissiveIntensity={0.22}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
    </group>
  )
}
