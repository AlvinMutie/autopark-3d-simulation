import Vehicle from './Vehicle'
import {
  EV_CHARGERS,
  HAZARD_CONES,
  LIGHT_POLES,
  PARKED_VEHICLES,
  STATIC_OBSTACLES,
} from '../simulation/parkingLayout'

function LightPole({ x, z, rotation, isDusk = false }) {
  return (
    <group position={[x, 0, z]} rotation={[0, rotation, 0]}>
      {/* Concrete pedestal footing */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.17, 0.21, 0.44, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.86} />
      </mesh>
      {/* Steel base flange plate */}
      <mesh position={[0, 0.455, 0]} receiveShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.035, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.32} />
      </mesh>
      {/* Tapered pole shaft */}
      <mesh position={[0, 2.86, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.082, 4.82, 16]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.34} />
      </mesh>
      {/* Pole top cap */}
      <mesh position={[0, 5.29, 0]}>
        <cylinderGeometry args={[0.056, 0.056, 0.05, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Horizontal bracket arm extending cleanly from shaft */}
      <mesh position={[0, 5.2, 0.48]} castShadow>
        <boxGeometry args={[0.075, 0.065, 0.96]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.34} />
      </mesh>
      {/* Diagonal support gusset brace */}
      <mesh position={[0, 5.04, 0.18]} rotation={[Math.PI / 4, 0, 0]}>
        <boxGeometry args={[0.045, 0.04, 0.36]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.34} />
      </mesh>
      {/* Architectural LED luminaire housing */}
      <mesh position={[0, 5.17, 0.98]} castShadow>
        <boxGeometry args={[0.38, 0.075, 0.54]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.28} />
      </mesh>
      {/* Flat recessed downward-facing LED lens diffuser */}
      <mesh position={[0, 5.128, 0.98]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.3, 0.44]} />
        <meshStandardMaterial
          color="#fefce8"
          emissive="#fde68a"
          emissiveIntensity={isDusk ? 4.2 : 0.45}
        />
      </mesh>
      {/* Subtle warm light pool on the asphalt at dusk */}
      {isDusk && (
        <pointLight
          position={[0, 4.9, 0.98]}
          intensity={14}
          distance={14}
          decay={2}
          color="#ffe4b5"
        />
      )}
    </group>
  )
}

function TrafficCone({ x, z, onClick }) {
  return (
    <group
      position={[x, 0, z]}
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      onPointerOver={() => {
        if (onClick) document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        if (onClick) document.body.style.cursor = 'auto'
      }}
    >
      {/* Weighted rubber base */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.06, 0.42]} />
        <meshStandardMaterial color="#181c22" roughness={0.9} />
      </mesh>
      {/* Safety-orange tapered cone */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.045, 0.165, 0.62, 16]} />
        <meshStandardMaterial color="#f97316" roughness={0.55} />
      </mesh>
      {/* Twin reflective white collars */}
      <mesh position={[0, 0.44, 0]}>
        <cylinderGeometry args={[0.088, 0.106, 0.09, 16]} />
        <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.28} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.125, 0.142, 0.075, 16]} />
        <meshStandardMaterial color="#f8fafc" emissive="#e2e8f0" emissiveIntensity={0.22} roughness={0.35} />
      </mesh>
    </group>
  )
}

function Bollard({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.08, 12]} />
        <meshStandardMaterial color="#64748b" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.84, 16]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Dark reflective collar band */}
      <mesh position={[0, 0.72, 0]}>
        <cylinderGeometry args={[0.089, 0.089, 0.1, 16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <sphereGeometry args={[0.085, 12, 8]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.38} metalness={0.3} />
      </mesh>
    </group>
  )
}

function EvCharger({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      {/* Concrete base pad */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[0.72, 0.12, 0.46]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.86} />
      </mesh>
      {/* Sleek pedestal tower */}
      <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 1.5, 0.24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.32} />
      </mesh>
      {/* White front bezel */}
      <mesh position={[0, 0.94, 0.124]}>
        <boxGeometry args={[0.32, 1.05, 0.02]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.3} />
      </mesh>
      {/* Status screen & glowing EV indicator bar */}
      <mesh position={[0, 1.12, 0.138]}>
        <boxGeometry args={[0.24, 0.2, 0.01]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} />
      </mesh>
      <mesh position={[0, 1.48, 0.125]}>
        <boxGeometry args={[0.3, 0.05, 0.015]} />
        <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={1.6} />
      </mesh>
    </group>
  )
}

function CartCorral({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      {/* Low concrete curb base */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[2.0, 0.06, 3.25]} />
        <meshStandardMaterial color="#3b424d" roughness={0.9} />
      </mesh>
      {/* Left & right tubular guard rails */}
      {[-0.95, 0.95].map((rx) => (
        <group key={rx}>
          {[-1.5, 0, 1.5].map((rz) => (
            <mesh key={rz} position={[rx, 0.45, rz]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.9, 10]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
            </mesh>
          ))}
          <mesh position={[rx, 0.85, 0]} castShadow>
            <boxGeometry args={[0.07, 0.07, 3.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
          </mesh>
          <mesh position={[rx, 0.45, 0]}>
            <boxGeometry args={[0.05, 0.05, 3.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
          </mesh>
        </group>
      ))}
      {/* Back rail */}
      <mesh position={[0, 0.85, -1.52]} castShadow>
        <boxGeometry args={[1.95, 0.07, 0.07]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.28} />
      </mesh>
      {/* Nested shopping carts inside corral */}
      {[-0.45, 0.45].map((cx) =>
        [-0.75, -0.35, 0.05].map((cz, i) => (
          <group key={`${cx}-${i}`} position={[cx, 0, cz]}>
            <mesh position={[0, 0.56, 0]} castShadow>
              <boxGeometry args={[0.52, 0.36, 0.62]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.84, -0.26]}>
              <boxGeometry args={[0.5, 0.045, 0.045]} />
              <meshStandardMaterial color="#0ea5e9" roughness={0.4} />
            </mesh>
          </group>
        ))
      )}
    </group>
  )
}

function DynamicPedestrian({ pedestrian }) {
  if (!pedestrian || !pedestrian.active) return null
  return (
    <group position={[pedestrian.x, 0, pedestrian.z]}>
      {/* Soft shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.28, 16]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      {/* Legs / torso */}
      <mesh position={[0, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.12, 0.9, 12]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>
      {/* Jacket */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <capsuleGeometry args={[0.19, 0.38, 6, 12]} />
        <meshStandardMaterial color="#0284c7" roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.145, 14, 14]} />
        <meshStandardMaterial color="#e2b494" roughness={0.7} />
      </mesh>
    </group>
  )
}

export default function Obstacles({
  showHazardCones = true,
  customCones = [],
  onRemoveCustomCone,
  dynamicPedestrian = null,
  isDusk = false,
}) {
  return (
    <group>
      {/* Stationary parked vehicles */}
      {PARKED_VEHICLES.map((car) => (
        <Vehicle
          key={car.id}
          position={[car.x, 0, car.z]}
          rotation={car.rotation}
          color={car.color}
          variant={car.variant}
        />
      ))}

      {/* EV charging pedestals */}
      {EV_CHARGERS.map((chg) => (
        <EvCharger key={chg.id} x={chg.x} z={chg.z} />
      ))}

      {/* Static lot obstacles (bollards & shopping cart return corral) */}
      {STATIC_OBSTACLES.map((obs) => {
        if (obs.type === 'bollard') return <Bollard key={obs.id} x={obs.x} z={obs.z} />
        if (obs.type === 'corral') return <CartCorral key={obs.id} x={obs.x} z={obs.z} />
        return null
      })}

      {/* Toggleable default hazard cones */}
      {showHazardCones &&
        HAZARD_CONES.map((cone) => (
          <TrafficCone key={cone.id} x={cone.x} z={cone.z} />
        ))}

      {/* Interactive user-placed cones (click a cone to remove it) */}
      {customCones.map((cone) => (
        <TrafficCone
          key={cone.id}
          x={cone.x}
          z={cone.z}
          onClick={() => onRemoveCustomCone?.(cone.id)}
        />
      ))}

      {/* Dynamic crossing pedestrian */}
      <DynamicPedestrian pedestrian={dynamicPedestrian} />

      {/* Perimeter lighting poles */}
      {LIGHT_POLES.map((pole) => (
        <LightPole
          key={pole.id}
          x={pole.x}
          z={pole.z}
          rotation={pole.rotation}
          isDusk={isDusk}
        />
      ))}
    </group>
  )
}
