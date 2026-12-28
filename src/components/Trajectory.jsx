import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LOT_CONFIG } from '../simulation/parkingLayout'
import { createTrajectoryNodeMaterial } from '../shaders/tslMaterials'

function buildLineGeometry(points, radius = 0.032, yOffset = 0.055) {
  if (!points || points.length < 2) return null
  const vectors = points.map((p) => new THREE.Vector3(p.x, yOffset, p.z))
  const curve = new THREE.CatmullRomCurve3(vectors)
  return new THREE.TubeGeometry(curve, Math.max(16, points.length * 2), radius, 6, false)
}

function FlatPolyline({ points, y = 0.04, color = '#dc2626', opacity = 0.35 }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(points.length * 3)
    for (let i = 0; i < points.length; i++) {
      arr[i * 3] = points[i].x
      arr[i * 3 + 1] = y
      arr[i * 3 + 2] = points[i].z
    }
    return arr
  }, [points, y])

  return (
    <line>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={points.length} array={positions} itemSize={3} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </line>
  )
}

function FootprintOutline({ corners, y = 0.038, color = '#2563eb', opacity = 0.28 }) {
  const positions = useMemo(() => {
    const arr = new Float32Array(4 * 3)
    for (let i = 0; i < 4; i++) {
      arr[i * 3] = corners[i].x
      arr[i * 3 + 1] = y
      arr[i * 3 + 2] = corners[i].z
    }
    return arr
  }, [corners, y])

  return (
    <lineLoop>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={4} array={positions} itemSize={3} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={opacity} />
    </lineLoop>
  )
}

export default function Trajectory({
  path,
  targetSpace,
  visible = true,
  showDebug = false,
  progress = 0,
}) {
  const runnerRef = useRef(null)
  const isParked = progress >= 0.99

  const forwardMat = useMemo(
    () => createTrajectoryNodeMaterial('#2563eb', isParked ? 0.28 : 0.96),
    [isParked]
  )
  const reverseMat = useMemo(
    () => createTrajectoryNodeMaterial('#d97706', isParked ? 0.28 : 0.96),
    [isParked]
  )

  const { forwardGeo, reverseGeo, allPoints } = useMemo(() => {
    if (!path || !path.waypoints || path.waypoints.length < 2) {
      return { forwardGeo: null, reverseGeo: null, allPoints: [] }
    }

    const forwardPts = []
    const reversePts = []
    for (let i = 0; i < path.waypoints.length; i++) {
      const wp = path.waypoints[i]
      if (wp.gear === 'D') {
        forwardPts.push(wp)
      } else {
        if (reversePts.length === 0 && forwardPts.length > 0) {
          reversePts.push(forwardPts[forwardPts.length - 1])
        }
        reversePts.push(wp)
      }
    }

    return {
      forwardGeo: buildLineGeometry(forwardPts, 0.036, 0.056),
      reverseGeo: buildLineGeometry(reversePts, 0.036, 0.058),
      allPoints: path.waypoints,
    }
  }, [path])

  useFrame(({ clock }) => {
    if (runnerRef.current && allPoints.length > 2 && !isParked) {
      const t = (clock.elapsedTime * 0.24) % 1
      const idx = Math.min(allPoints.length - 1, Math.floor(t * (allPoints.length - 1)))
      const wp = allPoints[idx]
      runnerRef.current.position.set(wp.x, 0.085, wp.z)
      runnerRef.current.material.color.set(wp.gear === 'R' ? '#d97706' : '#2563eb')
    }
  })

  if (!path || !targetSpace) return null

  const { vehicleWidth, vehicleLength } = LOT_CONFIG
  const hw = vehicleWidth / 2
  const hl = vehicleLength / 2
  const cornerLen = 0.52

  return (
    <group>
      {/* Planner Debug Overlay: rejected colliding curves, runners-up, and swept OBB envelope */}
      {showDebug && path.debug && (
        <group>
          {path.debug.rejected.map((cand, idx) => (
            <FlatPolyline
              key={`rej-${idx}`}
              points={cand.points}
              y={0.032}
              color="#dc2626"
              opacity={0.32}
            />
          ))}
          {path.debug.runnersUp.map((cand, idx) => (
            <FlatPolyline
              key={`alt-${idx}`}
              points={cand.points}
              y={0.036}
              color="#64748b"
              opacity={0.28}
            />
          ))}
          {path.debug.sweptFootprints.map((corners, idx) => (
            <FootprintOutline
              key={`obb-${idx}`}
              corners={corners}
              y={0.038}
              color="#2563eb"
              opacity={0.26}
            />
          ))}
        </group>
      )}

      {/* Primary winning trajectory (crisp thin engineering lines, no neon bloat) */}
      {visible && path.valid && (
        <group>
          {forwardGeo && <mesh geometry={forwardGeo} material={forwardMat} />}
          {reverseGeo && <mesh geometry={reverseGeo} material={reverseMat} />}

          {/* Subtle traveling direction bead */}
          {!isParked && allPoints.length > 2 && (
            <mesh ref={runnerRef} position={[allPoints[0].x, 0.085, allPoints[0].z]}>
              <sphereGeometry args={[0.075, 12, 12]} />
              <meshBasicMaterial color="#2563eb" />
            </mesh>
          )}

          {/* Restrained D -> R cusp node marker */}
          {path.cuspPoint && !isParked && (
            <group position={[path.cuspPoint.x, 0.06, path.cuspPoint.z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.16, 0.22, 24]} />
                <meshBasicMaterial color="#d97706" depthWrite={false} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
                <circleGeometry args={[0.075, 16]} />
                <meshBasicMaterial color="#ffffff" depthWrite={false} />
              </mesh>
            </group>
          )}

          {/* Crisp corner L-bracket target pose indicator inside destination bay */}
          {!isParked && (
            <group
              position={[targetSpace.x, 0.044, targetSpace.z]}
              rotation={[0, targetSpace.rotation, 0]}
            >
              {[
                [-1, -1],
                [1, -1],
                [1, 1],
                [-1, 1],
              ].map(([sx, sz], i) => (
                <group key={i} position={[sx * hw, 0.004, sz * hl]}>
                  <mesh position={[-sx * (cornerLen / 2), 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[cornerLen, 0.055]} />
                    <meshBasicMaterial color="#2563eb" transparent opacity={0.9} depthWrite={false} />
                  </mesh>
                  <mesh position={[0, 0, -sz * (cornerLen / 2)]} rotation={[-Math.PI / 2, 0, 0]}>
                    <planeGeometry args={[0.055, cornerLen]} />
                    <meshBasicMaterial color="#2563eb" transparent opacity={0.9} depthWrite={false} />
                  </mesh>
                </group>
              ))}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
                <planeGeometry args={[0.36, 0.035]} />
                <meshBasicMaterial color="#2563eb" transparent opacity={0.65} depthWrite={false} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
                <planeGeometry args={[0.035, 0.36]} />
                <meshBasicMaterial color="#2563eb" transparent opacity={0.65} depthWrite={false} />
              </mesh>
            </group>
          )}
        </group>
      )}
    </group>
  )
}
