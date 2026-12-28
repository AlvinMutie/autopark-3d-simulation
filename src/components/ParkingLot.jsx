import { useMemo } from 'react'
import ParkingSpace from './ParkingSpace'
import { LOT_CONFIG } from '../simulation/parkingLayout'
import { createAsphaltNodeMaterial } from '../shaders/tslMaterials'

// Low-profile architectural corner planter shrub outside the drivable area.
function CornerPlanter({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      {/* Concrete planter curb */}
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.22, 1.25]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
      </mesh>
      {/* Mulch soil bed */}
      <mesh position={[0, 0.225, 0]} receiveShadow>
        <boxGeometry args={[1.82, 0.04, 0.98]} />
        <meshStandardMaterial color="#3d352e" roughness={0.96} />
      </mesh>
      {/* Subtle manicured low shrubs */}
      <mesh position={[-0.45, 0.42, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.36, 1]} />
        <meshStandardMaterial color="#4a6b52" roughness={0.88} />
      </mesh>
      <mesh position={[0.15, 0.48, 0.06]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial color="#3f6147" roughness={0.88} />
      </mesh>
      <mesh position={[0.58, 0.38, -0.05]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.28, 1]} />
        <meshStandardMaterial color="#55785d" roughness={0.88} />
      </mesh>
    </group>
  )
}

export default function ParkingLot({
  spaces,
  selectedSpaceId,
  parkedSpaceId,
  canSelectSpace = false,
  placeConeMode = false,
  isDusk = false,
  onSelectSpace,
  onPlaceCone,
}) {
  const { width, depth, curbWidth, curbHeight } = LOT_CONFIG
  const asphaltMaterial = useMemo(() => createAsphaltNodeMaterial(), [])

  // Dashed lane centerline segments along the driving aisle (z = 0)
  const dashes = useMemo(() => {
    const items = []
    for (let x = -12.6; x <= 10.6; x += 2.2) {
      items.push(x)
    }
    return items
  }, [])

  // Hatched no-parking stripes on the far East margin
  const hatchStripes = useMemo(() => {
    const items = []
    for (let z = -6.8; z <= 6.8; z += 1.05) {
      items.push(z)
    }
    return items
  }, [])

  return (
    <group>
      {/* Wide surrounding ground plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.06, 0]} receiveShadow>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial color={isDusk ? '#18202c' : '#d2dae2'} roughness={0.96} metalness={0} />
      </mesh>

      {/* Connecting West access road running North-South past lot entrance */}
      <group position={[-18.4, -0.025, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[6.8, 0.04, 62]} />
          <meshStandardMaterial color={isDusk ? '#232830' : '#3d444e'} roughness={0.9} />
        </mesh>
        {/* Dashed road centerline */}
        {[-22, -17, -12, -7, 7, 12, 17, 22].map((rz) => (
          <mesh key={rz} position={[0, 0.025, rz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.14, 2.6]} />
            <meshStandardMaterial color="#e2e8f0" transparent opacity={0.5} />
          </mesh>
        ))}
      </group>

      {/* Architectural concrete apron framing the parking lot */}
      <mesh position={[0, -0.03, 0]} receiveShadow>
        <boxGeometry args={[width + 3.2, 0.06, depth + 3.2]} />
        <meshStandardMaterial color={isDusk ? '#2a323e' : '#c6cfd8'} roughness={0.9} />
      </mesh>

      {/* North low modern building facade & sidewalk overhang (architectural context without blocking view) */}
      <group position={[0, 0, -12.6]}>
        <mesh position={[0, 0.06, 1.3]} receiveShadow>
          <boxGeometry args={[width + 3.2, 0.12, 2.6]} />
          <meshStandardMaterial color={isDusk ? '#313a47' : '#bcc6d1'} roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.35, -0.8]} castShadow receiveShadow>
          <boxGeometry args={[24, 2.7, 2.2]} />
          <meshStandardMaterial color={isDusk ? '#1f2631' : '#e8edf2'} roughness={0.78} />
        </mesh>
        {/* Subtle dark architectural window band */}
        <mesh position={[0, 1.25, 0.32]}>
          <boxGeometry args={[21.5, 1.5, 0.06]} />
          <meshStandardMaterial
            color={isDusk ? '#0f172a' : '#263241'}
            emissive={isDusk ? '#fef3c7' : '#000000'}
            emissiveIntensity={isDusk ? 0.28 : 0}
            roughness={0.18}
            metalness={0.4}
          />
        </mesh>
        {/* Thin dark roof fascia */}
        <mesh position={[0, 2.76, -0.5]} castShadow>
          <boxGeometry args={[24.6, 0.18, 2.9]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.3} />
        </mesh>
      </group>

      {/* Main asphalt slab driven by procedural TSL shader (WebGPU + WebGL2) */}
      <mesh
        position={[0, -0.015, 0]}
        material={asphaltMaterial}
        receiveShadow
        onClick={(e) => {
          if (!placeConeMode) return
          e.stopPropagation()
          onPlaceCone?.(e.point.x, e.point.z)
        }}
        onPointerOver={() => {
          if (placeConeMode) document.body.style.cursor = 'crosshair'
        }}
        onPointerOut={() => {
          if (placeConeMode) document.body.style.cursor = 'auto'
        }}
      >
        <boxGeometry args={[width, 0.04, depth]} />
      </mesh>

      {/* Painted pedestrian crosswalk (where dynamic pedestrian crosses) */}
      <group position={[-8.6, 0.008, 0]}>
        {[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((cz) => (
          <mesh key={cz} position={[0, 0, cz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[1.2, 0.34]} />
            <meshStandardMaterial color="#f1f5f9" transparent opacity={0.58} roughness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Subtle tire-track wear strips along central driving aisle */}
      {[-0.9, 0.9].map((tz) => (
        <mesh key={tz} position={[-0.5, 0.006, tz]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[25.5, 0.55]} />
          <meshStandardMaterial color="#1f242b" transparent opacity={0.14} roughness={0.78} />
        </mesh>
      ))}

      {/* Perimeter concrete curbs */}
      <group>
        <mesh position={[0, curbHeight / 2, -depth / 2 - curbWidth / 2]} castShadow receiveShadow>
          <boxGeometry args={[width + curbWidth * 2, curbHeight, curbWidth]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
        </mesh>
        <mesh position={[0, curbHeight / 2, depth / 2 + curbWidth / 2]} castShadow receiveShadow>
          <boxGeometry args={[width + curbWidth * 2, curbHeight, curbWidth]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
        </mesh>
        <mesh position={[-width / 2 - curbWidth / 2, curbHeight / 2, -6.2]} castShadow receiveShadow>
          <boxGeometry args={[curbWidth, curbHeight, 5.6]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
        </mesh>
        <mesh position={[-width / 2 - curbWidth / 2, curbHeight / 2, 6.2]} castShadow receiveShadow>
          <boxGeometry args={[curbWidth, curbHeight, 5.6]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
        </mesh>
        <mesh position={[width / 2 + curbWidth / 2, curbHeight / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[curbWidth, curbHeight, depth]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
        </mesh>
      </group>

      {/* Outer crisp lot border markings */}
      <mesh position={[0, 0.007, -depth / 2 + 0.14]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width - 0.6, 0.11]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.72} transparent opacity={0.55} />
      </mesh>
      <mesh position={[0, 0.007, depth / 2 - 0.14]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[width - 0.6, 0.11]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.72} transparent opacity={0.55} />
      </mesh>

      {/* East safety hatched no-parking zone */}
      <group position={[13.45, 0.007, 0]}>
        <mesh position={[-1.0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.09, 14.8]} />
          <meshStandardMaterial color="#e2e8f0" transparent opacity={0.4} roughness={0.75} />
        </mesh>
        {hatchStripes.map((z) => (
          <mesh
            key={z}
            position={[0, 0, z]}
            rotation={[-Math.PI / 2, 0, -Math.PI / 5]}
            receiveShadow
          >
            <planeGeometry args={[2.0, 0.08]} />
            <meshStandardMaterial color="#f59e0b" transparent opacity={0.28} roughness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Subtle dashed lane centerline */}
      {dashes.map((x) => (
        <mesh key={x} position={[x, 0.007, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.15, 0.095]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} transparent opacity={0.48} />
        </mesh>
      ))}

      {/* Directional entrance arrows along West lane */}
      <group position={[-13.4, 0.008, 0.15]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
        <mesh position={[0, -0.38, 0]}>
          <planeGeometry args={[0.2, 0.95]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} transparent opacity={0.58} />
        </mesh>
        <mesh position={[0, 0.26, 0]}>
          <circleGeometry args={[0.42, 3]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.7} transparent opacity={0.58} />
        </mesh>
      </group>

      {/* Subtle architectural corner planters outside the driving surface */}
      <CornerPlanter x={-11.8} z={-10.1} />
      <CornerPlanter x={11.8} z={-10.1} />
      <CornerPlanter x={-11.8} z={10.1} />
      <CornerPlanter x={11.8} z={10.1} />

      {/* 8 marked parking bays */}
      {spaces.map((space) => (
        <ParkingSpace
          key={space.id}
          space={space}
          isSelected={space.id === selectedSpaceId}
          isParkedHere={space.id === parkedSpaceId}
          canSelect={canSelectSpace}
          onSelect={onSelectSpace}
        />
      ))}
    </group>
  )
}
