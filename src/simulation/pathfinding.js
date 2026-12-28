import { LOT_CONFIG } from './parkingLayout.js'
import { getVehicleObstacles } from './parkingLogic.js'

// Normalize angle into [-PI, PI]
export function normalizeAngle(angle) {
  let a = angle
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

// Compute the 4 world-space corners of a vehicle oriented bounding box (OBB).
// Local forward axis is +Z.
export function getVehicleCorners(pose, length = LOT_CONFIG.vehicleLength, width = LOT_CONFIG.vehicleWidth, margin = 0) {
  const h = pose.heading ?? pose.rotation ?? 0
  const fx = Math.sin(h)
  const fz = Math.cos(h)
  const rx = Math.cos(h)
  const rz = -Math.sin(h)
  const hl = length / 2 + margin
  const hw = width / 2 + margin

  return [
    { x: pose.x + fx * hl + rx * hw, z: pose.z + fz * hl + rz * hw },
    { x: pose.x + fx * hl - rx * hw, z: pose.z + fz * hl - rz * hw },
    { x: pose.x - fx * hl - rx * hw, z: pose.z - fz * hl - rz * hw },
    { x: pose.x - fx * hl + rx * hw, z: pose.z - fz * hl + rz * hw },
  ]
}

function projectCorners(corners, axisX, axisZ) {
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < corners.length; i++) {
    const p = corners[i].x * axisX + corners[i].z * axisZ
    if (p < min) min = p
    if (p > max) max = p
  }
  return { min, max }
}

// Separating Axis Theorem (SAT) overlap check between two oriented rectangles.
export function obbOverlap(cornersA, cornersB) {
  const polys = [cornersA, cornersB]
  for (let p = 0; p < polys.length; p++) {
    const poly = polys[p]
    for (let i = 0; i < 2; i++) {
      const a = poly[i]
      const b = poly[(i + 1) % poly.length]
      const edgeX = b.x - a.x
      const edgeZ = b.z - a.z
      const len = Math.hypot(edgeX, edgeZ) || 1
      const axisX = -edgeZ / len
      const axisZ = edgeX / len

      const projA = projectCorners(cornersA, axisX, axisZ)
      const projB = projectCorners(cornersB, axisX, axisZ)
      if (projA.max <= projB.min || projB.max <= projA.min) {
        return false
      }
    }
  }
  return true
}

// Distance from a point to a segment (used for clearance estimation).
function pointToBoxDistance(px, pz, box) {
  const h = box.rotation ?? 0
  const dx = px - box.x
  const dz = pz - box.z
  const localX = dx * Math.cos(h) - dz * Math.sin(h)
  const localZ = dx * Math.sin(h) + dz * Math.cos(h)
  const cx = Math.max(Math.abs(localX) - box.width / 2, 0)
  const cz = Math.max(Math.abs(localZ) - box.length / 2, 0)
  return Math.hypot(cx, cz)
}

// Minimum clearance from ego corners and edge midpoints to all obstacles + lot curbs.
export function computePoseClearance(pose, obstacles = getVehicleObstacles()) {
  const corners = getVehicleCorners(pose)
  const halfLotW = LOT_CONFIG.width / 2 - 0.12
  const halfLotD = LOT_CONFIG.depth / 2 - 0.12

  let minClearance = Infinity

  // Check lot boundary clearance
  for (const c of corners) {
    const dx = halfLotW - Math.abs(c.x)
    const dz = halfLotD - Math.abs(c.z)
    const boundDist = Math.min(dx, dz)
    if (boundDist < minClearance) minClearance = boundDist
  }

  // Check obstacle collision and approximate clearance
  for (const obs of obstacles) {
    const obsCorners = getVehicleCorners(
      { x: obs.x, z: obs.z, heading: obs.rotation },
      obs.length,
      obs.width,
      0
    )
    if (obbOverlap(corners, obsCorners)) {
      return -1 // Collision detected
    }

    for (const c of corners) {
      const d = pointToBoxDistance(c.x, c.z, obs)
      if (d < minClearance) minClearance = d
    }
    for (const oc of obsCorners) {
      const d = pointToBoxDistance(oc.x, oc.z, {
        x: pose.x,
        z: pose.z,
        rotation: pose.heading ?? pose.rotation ?? 0,
        width: LOT_CONFIG.vehicleWidth,
        length: LOT_CONFIG.vehicleLength,
      })
      if (d < minClearance) minClearance = d
    }
  }

  return minClearance
}

export function isPoseSafe(pose, obstacles = getVehicleObstacles(), minMargin = 0.08) {
  return computePoseClearance(pose, obstacles) >= minMargin
}

// Sample a smooth straight segment between two points with constant heading and gear.
function sampleLine(x0, z0, x1, z1, heading, gear, phase, stepSize = 0.25) {
  const dist = Math.hypot(x1 - x0, z1 - z0)
  const steps = Math.max(2, Math.ceil(dist / stepSize))
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    pts.push({
      x: x0 + (x1 - x0) * t,
      z: z0 + (z1 - z0) * t,
      heading,
      gear,
      phase,
      curvature: 0,
    })
  }
  return pts
}

// Sample a smooth forward S-curve transition (cosine lateral blend) inside the aisle
// from the ego start pose to the setup pose facing +X (heading = PI/2).
function sampleAisleApproach(startPose, setupX, setupZ, stepSize = 0.22) {
  const dx = setupX - startPose.x
  const dz = setupZ - startPose.z
  const dist = Math.max(0.5, Math.hypot(dx, dz))
  const steps = Math.max(6, Math.ceil(dist / stepSize))
  const pts = []

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Smooth cosine ease on lateral Z so entry & exit tangents align cleanly with +X
    const smooth = 0.5 - 0.5 * Math.cos(Math.PI * t)
    const x = startPose.x + dx * t
    const z = startPose.z + dz * smooth
    const dzdt = dz * 0.5 * Math.PI * Math.sin(Math.PI * t)
    const dxdt = dx
    const heading = Math.atan2(dxdt, dzdt) // Since local forward is +Z
    const d2zdt2 = dz * 0.5 * Math.PI * Math.PI * Math.cos(Math.PI * t)
    const speedSq = dxdt * dxdt + dzdt * dzdt
    // Signed curvature for steering preview
    const curvature = speedSq > 1e-4 ? (dxdt * d2zdt2) / Math.pow(speedSq, 1.5) : 0

    pts.push({
      x,
      z,
      heading,
      gear: 'D',
      phase: 'approaching',
      curvature: -curvature,
    })
  }
  return pts
}

// Build a physically accurate constant-steering-angle reverse perpendicular maneuver
// into either a North or South bay.
function buildReversePerpendicularCandidate(startPose, targetSpace, radius, entryZ, setupZOffset = 0) {
  const isNorth = targetSpace.row === 'north'
  const bx = targetSpace.x
  const bz = targetSpace.z

  // Circle center lies along the bay entry line, offset by +radius in X (east of bay)
  // Setup point is at (bx + radius, setupZ) facing East (+X, heading = PI/2).
  // Arc sweeps 90 degrees while reversing into (bx, entryZ) facing targetSpace.rotation.
  const arcSteps = 28
  const arcPoints = []

  const setupX = bx + radius
  const setupZ = isNorth ? entryZ + radius + setupZOffset : entryZ - radius - setupZOffset
  const actualEntryZ = isNorth ? setupZ - radius : setupZ + radius

  // Ensure the setup pose sits cleanly past the ego vehicle so the vehicle drives forward to stage
  if (setupX < startPose.x + 1.2) {
    return null
  }

  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps
    if (isNorth) {
      // North bay: target heading = 0 (facing +Z, reversing toward -Z)
      const heading = (Math.PI / 2) * (1 - t)
      const x = bx + radius * (1 - Math.cos(heading))
      const z = actualEntryZ + radius * Math.sin(heading)
      arcPoints.push({
        x,
        z,
        heading,
        gear: 'R',
        phase: 'reversing',
        // Heading decreases while reversing -> front wheels turned left (+delta in our +Z frame)
        curvature: -1 / radius,
      })
    } else {
      // South bay: target heading = PI (facing -Z, reversing toward +Z)
      const heading = Math.PI / 2 + (Math.PI / 2) * t
      const x = bx + radius * (1 + Math.cos(heading))
      const z = actualEntryZ - radius * Math.sin(heading)
      arcPoints.push({
        x,
        z,
        heading,
        gear: 'R',
        phase: 'reversing',
        // Heading increases while reversing -> front wheels turned right (-delta)
        curvature: 1 / radius,
      })
    }
  }

  const startArc = arcPoints[0]
  const approachPoints = sampleAisleApproach(startPose, startArc.x, startArc.z)

  // Final straight reverse alignment inside the parking bay
  const endArc = arcPoints[arcPoints.length - 1]
  const finalHeading = isNorth ? 0 : Math.PI
  const alignPoints = sampleLine(endArc.x, endArc.z, bx, bz, finalHeading, 'R', 'aligning', 0.2)

  // Concatenate, avoiding duplicate seam points
  const waypoints = [
    ...approachPoints,
    ...arcPoints.slice(1),
    ...alignPoints.slice(1),
  ]

  // Compute cumulative arc length along the path
  let totalLength = 0
  const withDist = waypoints.map((pt, idx) => {
    if (idx > 0) {
      totalLength += Math.hypot(pt.x - waypoints[idx - 1].x, pt.z - waypoints[idx - 1].z)
    }
    return { ...pt, s: totalLength }
  })

  return {
    waypoints: withDist,
    totalLength,
    radius,
    cuspPoint: { x: startArc.x, z: startArc.z },
    bayEntryPoint: { x: endArc.x, z: endArc.z },
    maneuver: 'reverse-perpendicular',
  }
}

// Evaluate every waypoint against all parked vehicles and lot curbs using SAT OBB collision checking.
function evaluateCandidate(candidate, obstacles) {
  let minClearance = Infinity
  let collides = false

  for (let i = 0; i < candidate.waypoints.length; i++) {
    const wp = candidate.waypoints[i]
    const clearance = computePoseClearance(wp, obstacles)
    if (clearance < 0) {
      collides = true
      minClearance = -1
      break
    }
    if (clearance < minClearance) {
      minClearance = clearance
    }
  }

  // Prefer high clearance first, then shorter smooth paths
  const score = collides ? -1000 : minClearance * 10 - candidate.totalLength * 0.15
  return { ...candidate, minClearance, collides, score }
}

function buildDebugSummary(candidates, winner) {
  // Keep lightweight point arrays for the Planner Debug overlay
  const downsample = (wps) => wps.filter((_, i) => i % 3 === 0 || i === wps.length - 1).map((p) => ({ x: p.x, z: p.z }))
  const rejected = candidates
    .filter((c) => c.collides)
    .slice(0, 12)
    .map((c) => ({ points: downsample(c.waypoints), radius: c.radius }))
  const runnersUp = candidates
    .filter((c) => !c.collides && c !== winner)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((c) => ({ points: downsample(c.waypoints), radius: c.radius }))

  const sweptFootprints = winner
    ? winner.waypoints
        .filter((_, i) => i % 8 === 0 || i === winner.waypoints.length - 1)
        .map((wp) => getVehicleCorners(wp))
    : []

  return {
    totalEvaluated: candidates.length,
    rejectedCount: candidates.filter((c) => c.collides).length,
    validCount: candidates.filter((c) => !c.collides).length,
    rejected,
    runnersUp,
    sweptFootprints,
  }
}

// Public API: calculates the best collision-free parking trajectory from startPose to targetSpace.
export function calculateParkingPath(startPose, targetSpace, obstacles = getVehicleObstacles()) {
  if (!targetSpace) return null

  const isNorth = targetSpace.row === 'north'
  const candidateRadii = [3.6, 4.0, 4.4, 4.8, 5.2, 5.6, 6.0]
  const entryZOffsets = isNorth
    ? [-3.6, -3.3, -3.0, -2.7, -2.4]
    : [3.6, 3.3, 3.0, 2.7, 2.4]

  const candidates = []
  for (const r of candidateRadii) {
    for (const ez of entryZOffsets) {
      const cand = buildReversePerpendicularCandidate(startPose, targetSpace, r, ez)
      if (cand) {
        candidates.push(evaluateCandidate(cand, obstacles))
      }
    }
  }

  const safeCandidates = candidates.filter((c) => !c.collides && c.minClearance >= 0.12)
  if (safeCandidates.length > 0) {
    safeCandidates.sort((a, b) => b.score - a.score)
    const best = safeCandidates[0]
    return {
      ...best,
      targetSpaceId: targetSpace.id,
      valid: true,
      debug: buildDebugSummary(candidates, best),
    }
  }

  // Fallback: if strict margin wasn't met, pick the safest non-colliding candidate
  const nonColliding = candidates.filter((c) => !c.collides)
  if (nonColliding.length > 0) {
    nonColliding.sort((a, b) => b.minClearance - a.minClearance)
    const best = nonColliding[0]
    return {
      ...best,
      targetSpaceId: targetSpace.id,
      valid: true,
      debug: buildDebugSummary(candidates, best),
    }
  }

  return {
    waypoints: [],
    totalLength: 0,
    targetSpaceId: targetSpace.id,
    valid: false,
    collides: true,
    minClearance: -1,
    debug: buildDebugSummary(candidates, null),
  }
}

// Utility for real-time sensor readings: computes closest distance from the ego vehicle
// in 4 sectors (front, rear, left, right) against all obstacles and lot walls.
export function computeSensorReadings(egoPose, obstacles = getVehicleObstacles(), maxRange = 6.5) {
  const h = egoPose.heading ?? 0
  const sectors = {
    front: { angle: h, minDist: maxRange, alert: 'clear' },
    rear: { angle: h + Math.PI, minDist: maxRange, alert: 'clear' },
    left: { angle: h + Math.PI / 2, minDist: maxRange, alert: 'clear' },
    right: { angle: h - Math.PI / 2, minDist: maxRange, alert: 'clear' },
  }

  const halfLen = LOT_CONFIG.vehicleLength / 2
  const halfWid = LOT_CONFIG.vehicleWidth / 2
  const halfLotW = LOT_CONFIG.width / 2
  const halfLotD = LOT_CONFIG.depth / 2

  const updateSector = (key, dist) => {
    if (dist < sectors[key].minDist) {
      sectors[key].minDist = Math.max(0, dist)
    }
  }

  // Transform each obstacle's corners + center into the ego vehicle's local frame
  const cosH = Math.cos(-h)
  const sinH = Math.sin(-h)

  for (const obs of obstacles) {
    const samplePts = [
      { x: obs.x, z: obs.z },
      ...getVehicleCorners({ x: obs.x, z: obs.z, heading: obs.rotation }, obs.length, obs.width, 0),
    ]
    for (const p of samplePts) {
      const dx = p.x - egoPose.x
      const dz = p.z - egoPose.z
      // Rotate into ego local frame where +Z is forward and +X is left
      const lx = dx * Math.cos(h) - dz * Math.sin(h)
      const lz = dx * Math.sin(h) + dz * Math.cos(h)

      const forwardDist = lz - halfLen
      const rearDist = -lz - halfLen
      const sideDist = Math.abs(lx) - halfWid

      if (Math.abs(lx) < halfWid + 1.1 && lz > 0) {
        updateSector('front', Math.max(0, forwardDist))
      }
      if (Math.abs(lx) < halfWid + 1.1 && lz < 0) {
        updateSector('rear', Math.max(0, rearDist))
      }
      if (Math.abs(lz) < halfLen + 0.5 && lx > 0) {
        updateSector('left', Math.max(0, sideDist))
      }
      if (Math.abs(lz) < halfLen + 0.5 && lx < 0) {
        updateSector('right', Math.max(0, sideDist))
      }
    }
  }

  // Also sample lot perimeter curb distance along each sensor axis
  Object.keys(sectors).forEach((key) => {
    const ang = sectors[key].angle
    const dx = Math.sin(ang)
    const dz = Math.cos(ang)
    const offset = key === 'front' || key === 'rear' ? halfLen : halfWid
    const tx = dx !== 0 ? ((dx > 0 ? halfLotW : -halfLotW) - egoPose.x) / dx : Infinity
    const tz = dz !== 0 ? ((dz > 0 ? halfLotD : -halfLotD) - egoPose.z) / dz : Infinity
    const wallDist = Math.min(tx > 0 ? tx : Infinity, tz > 0 ? tz : Infinity) - offset
    if (wallDist >= 0) updateSector(key, wallDist)

    const d = sectors[key].minDist
    sectors[key].alert = d < 1.1 ? 'danger' : d < 2.4 ? 'caution' : 'clear'
  })

  // Unused vars retained for clarity if extended later
  void cosH
  void sinH

  const closestOverall = Math.min(
    sectors.front.minDist,
    sectors.rear.minDist,
    sectors.left.minDist,
    sectors.right.minDist
  )

  return { sectors, closestOverall, maxRange }
}
