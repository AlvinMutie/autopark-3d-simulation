import {
  HAZARD_CONES,
  LOT_CONFIG,
  PARKED_VEHICLES,
  PARKING_SPACES,
  STATIC_OBSTACLES,
} from './parkingLayout.js'

// Returns oriented bounding box obstacles for parked vehicles + static lot props
// (+ optional default hazard cones + any user-placed custom cones).
export function getVehicleObstacles(includeCones = true, customCones = []) {
  const carObstacles = PARKED_VEHICLES.map((car) => {
    const isSuv = car.variant === 'suv'
    return {
      id: car.id,
      type: 'vehicle',
      spaceId: car.spaceId,
      x: car.x,
      z: car.z,
      rotation: car.rotation,
      length: isSuv ? 4.55 : 4.48,
      width: isSuv ? 1.92 : 1.88,
    }
  })

  return [
    ...carObstacles,
    ...STATIC_OBSTACLES,
    ...(includeCones ? HAZARD_CONES : []),
    ...customCones,
  ]
}

// Space detection: evaluates each marked parking bay against actual parked-vehicle obstacles.
export function detectParkingSpaces(spaces = PARKING_SPACES, obstacles = getVehicleObstacles()) {
  const halfBayW = LOT_CONFIG.bayWidth / 2
  const halfBayL = LOT_CONFIG.bayLength / 2

  return spaces.map((space) => {
    const occupyingObstacle = obstacles.find(
      (obs) =>
        obs.type === 'vehicle' &&
        Math.abs(obs.x - space.x) < halfBayW * 0.9 &&
        Math.abs(obs.z - space.z) < halfBayL * 0.9
    )

    const occupied = Boolean(occupyingObstacle)
    return {
      ...space,
      occupied,
      available: !occupied,
      occupyingVehicleId: occupyingObstacle ? occupyingObstacle.id : null,
    }
  })
}

// Space selection: scores available bays by travel distance, adjacent-car comfort margin,
// and slight bonus for EV charging availability.
export function selectBestSpace(detectedSpaces, egoPose, obstacles = getVehicleObstacles()) {
  const available = detectedSpaces.filter((s) => s.available)
  if (available.length === 0) return null

  const scored = available.map((space) => {
    const dx = space.x - egoPose.x
    const dz = space.z - egoPose.z
    const dist = Math.hypot(dx, dz)

    const adjacentOccupied = obstacles.filter(
      (obs) =>
        obs.type === 'vehicle' &&
        Math.abs(obs.z - space.z) < 2.5 &&
        Math.abs(obs.x - space.x) < LOT_CONFIG.bayWidth * 1.4
    ).length

    const evBonus = space.hasCharger ? -0.9 : 0
    const score = dist + adjacentOccupied * 2.0 + evBonus
    return { space, score, dist, adjacentOccupied }
  })

  scored.sort((a, b) => a.score - b.score)
  return scored[0].space
}

export function getParkingStats(detectedSpaces) {
  const total = detectedSpaces.length
  const occupied = detectedSpaces.filter((s) => s.occupied).length
  const available = total - occupied
  return { total, occupied, available }
}
