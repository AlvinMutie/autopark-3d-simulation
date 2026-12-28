import { useMemo } from 'react'
import { createSensorFieldNodeMaterial } from '../shaders/tslMaterials'

const ALERT_COLORS = {
  clear: '#3b82f6',
  caution: '#d97706',
  danger: '#dc2626',
}

// Restrained technical proximity sensor overlay driven by TSL radial sweep
// and live 4-sector obstacle distance queries.
export default function Sensors({ pose, readings, visible = true }) {
  const sensorFieldMaterial = useMemo(() => createSensorFieldNodeMaterial(), [])

  const tickAngles = useMemo(() => {
    const arr = []
    for (let i = 0; i < 16; i++) {
      arr.push((i * Math.PI * 2) / 16)
    }
    return arr
  }, [])

  if (!visible || !readings) return null

  const { sectors, maxRange = 6.5 } = readings
  const baseRadius = 3.85

  const sectorConfigs = [
    // After rotation [-PI/2, 0, -PI/2], (cos t, sin t) maps to (sin t, 0, cos t):
    // t = 0 -> +Z (front), PI/2 -> +X (left), PI -> -Z (rear), -PI/2 -> -X (right)
    { key: 'front', thetaStart: -Math.PI / 4, thetaLength: Math.PI / 2, midAngle: 0 },
    { key: 'left', thetaStart: Math.PI / 4, thetaLength: Math.PI / 2, midAngle: Math.PI / 2 },
    { key: 'rear', thetaStart: (3 * Math.PI) / 4, thetaLength: Math.PI / 2, midAngle: Math.PI },
    { key: 'right', thetaStart: (-3 * Math.PI) / 4, thetaLength: Math.PI / 2, midAngle: -Math.PI / 2 },
  ]

  return (
    <group position={[pose.x, 0.042, pose.z]} rotation={[0, pose.heading, 0]}>
      {/* Subtle GPU-computed TSL radar field */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={sensorFieldMaterial}>
        <planeGeometry args={[baseRadius * 2, baseRadius * 2]} />
      </mesh>

      {/* Crisp calibration tick marks */}
      {tickAngles.map((ang, i) => (
        <mesh
          key={i}
          position={[Math.sin(ang) * (baseRadius - 0.07), 0.004, Math.cos(ang) * (baseRadius - 0.07)]}
          rotation={[-Math.PI / 2, 0, ang]}
        >
          <planeGeometry args={[i % 4 === 0 ? 0.04 : 0.02, i % 4 === 0 ? 0.2 : 0.1]} />
          <meshBasicMaterial color="#93c5fd" transparent opacity={i % 4 === 0 ? 0.55 : 0.28} depthWrite={false} />
        </mesh>
      ))}

      {/* Directional proximity sector arcs (color-coded strictly on live obstacle distance) */}
      {sectorConfigs.map(({ key, thetaStart, thetaLength, midAngle }) => {
        const sector = sectors[key]
        const alert = sector?.alert ?? 'clear'
        const alertColor = ALERT_COLORS[alert]
        const normalized = Math.max(0.24, Math.min(1, (sector?.minDist ?? maxRange) / maxRange))
        const radius = 1.58 + normalized * 2.18
        const isWarn = alert === 'caution' || alert === 'danger'

        return (
          <group key={key}>
            <group rotation={[-Math.PI / 2, 0, -Math.PI / 2]}>
              <mesh position={[0, 0, 0.008]}>
                <ringGeometry args={[1.45, radius, 28, 1, thetaStart, thetaLength]} />
                <meshBasicMaterial
                  color={alertColor}
                  transparent
                  opacity={alert === 'danger' ? 0.2 : alert === 'caution' ? 0.13 : 0.045}
                  depthWrite={false}
                />
              </mesh>
              <mesh position={[0, 0, 0.012]}>
                <ringGeometry args={[radius - 0.045, radius, 28, 1, thetaStart, thetaLength]} />
                <meshBasicMaterial
                  color={alertColor}
                  transparent
                  opacity={isWarn ? 0.9 : 0.45}
                  depthWrite={false}
                />
              </mesh>
            </group>

            {isWarn && (
              <mesh
                position={[Math.sin(midAngle) * radius, 0.055, Math.cos(midAngle) * radius]}
              >
                <sphereGeometry args={[0.075, 10, 10]} />
                <meshBasicMaterial color={alertColor} />
              </mesh>
            )}
          </group>
        )
      })}
    </group>
  )
}
