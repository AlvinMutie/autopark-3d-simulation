import { LOT_CONFIG } from './parkingLayout.js'
import { isPoseSafe, normalizeAngle } from './pathfinding.js'

const MAX_STEER_ANGLE = 0.62 // ~35.5 degrees max front wheel angle
const WHEELBASE = 2.72
const WHEEL_RADIUS = 0.33

export function createInitialVehicleState(startPose) {
  return {
    x: startPose.x,
    z: startPose.z,
    heading: startPose.rotation ?? startPose.heading ?? Math.PI / 2,
    speed: 0, // signed m/s (+ forward, - reverse)
    steerAngle: 0,
    wheelSpin: 0,
    gear: 'P',
    phase: 'ready', // ready | approaching | reversing | aligning | paused | hold | parked
    progress: 0, // 0..1 along total trajectory
    distanceTraveled: 0,
    braking: false,
    waypointIndex: 0,
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function lerpAngle(a, b, t) {
  const diff = normalizeAngle(b - a)
  return normalizeAngle(a + diff * t)
}

// Interpolate pose and metadata at arc-length `s` along a computed path.
export function samplePathAtDistance(path, s) {
  const wps = path.waypoints
  if (wps.length === 0) return null
  if (s <= 0) return { ...wps[0], index: 0 }
  if (s >= path.totalLength) return { ...wps[wps.length - 1], index: wps.length - 1 }

  let lo = 0
  let hi = wps.length - 1
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1
    if (wps[mid].s <= s) lo = mid
    else hi = mid
  }

  const a = wps[lo]
  const b = wps[hi]
  const segLen = b.s - a.s || 1
  const t = Math.max(0, Math.min(1, (s - a.s) / segLen))

  return {
    x: lerp(a.x, b.x, t),
    z: lerp(a.z, b.z, t),
    heading: lerpAngle(a.heading, b.heading, t),
    gear: a.gear,
    phase: a.phase,
    curvature: lerp(a.curvature ?? 0, b.curvature ?? 0, t),
    index: lo,
  }
}

// Check if a dynamic pedestrian is approaching or crossing inside the vehicle's travel corridor.
// Measured from the vehicle's front/rear BUMPER so the car always stops BEFORE the crosswalk.
function shouldYieldToDynamic(egoPose, gear, dynamicObstacle) {
  if (!dynamicObstacle || !dynamicObstacle.active) return false
  const dx = dynamicObstacle.x - egoPose.x
  const dz = dynamicObstacle.z - egoPose.z
  const dist = Math.hypot(dx, dz)
  if (dist > 8.5) return false

  const h = egoPose.heading
  // Project into ego local frame (+Z forward, +X left)
  const lx = dx * Math.cos(h) - dz * Math.sin(h)
  const lz = dx * Math.sin(h) + dz * Math.cos(h)
  const travelDir = gear === 'R' ? -1 : 1
  const halfLen = LOT_CONFIG.vehicleLength / 2

  // Signed distance from the active bumper (+ means ahead of bumper)
  const bumperAlong = lz * travelDir - halfLen

  // Stop BEFORE reaching the pedestrian/crosswalk (buffer 0.35m..4.5m ahead of bumper).
  // Use actual lane corridor width (|lx| < 2.2m) so the car resumes cleanly once
  // the pedestrian reaches the opposite sidewalk curb.
  return bumperAlong > 0.35 && bumperAlong < 4.5 && Math.abs(lx) < 2.2
}

// Advance the autonomous vehicle along the planned trajectory by dt seconds
// (scaled by simulation speedMultiplier). Respects static obstacle collision checks,
// dynamic pedestrian yielding, smooth acceleration/braking, steering limits, and wheel spin.
export function stepVehicle(
  state,
  path,
  dt,
  speedMultiplier = 1,
  obstacles = [],
  dynamicObstacle = null
) {
  if (!path || !path.waypoints || path.waypoints.length < 2) {
    return state
  }

  if (state.phase === 'parked') {
    return { ...state, speed: 0, braking: true, gear: 'P', steerAngle: lerp(state.steerAngle, 0, Math.min(1, dt * 6)) }
  }

  const scaledDt = Math.min(dt, 0.05) * speedMultiplier
  const currentS = state.distanceTraveled
  const totalS = path.totalLength

  const currentSample = samplePathAtDistance(path, currentS)

  // Dynamic pedestrian yield check: brake hard smoothly so bumper stops short of crosswalk
  if (shouldYieldToDynamic(state, currentSample.gear, dynamicObstacle)) {
    const slowed = Math.max(0, Math.abs(state.speed) - 9.5 * scaledDt)
    const dsYield = slowed * scaledDt
    const nextSYield = Math.min(totalS, currentS + dsYield)
    const yieldSample = samplePathAtDistance(path, nextSYield)
    return {
      ...state,
      x: yieldSample.x,
      z: yieldSample.z,
      heading: yieldSample.heading,
      speed: currentSample.gear === 'R' ? -slowed : slowed,
      braking: true,
      phase: 'yielding',
      gear: currentSample.gear,
      distanceTraveled: nextSYield,
      progress: nextSYield / totalS,
    }
  }
  const lookaheadS = Math.min(totalS, currentS + 0.35)
  const lookaheadSample = samplePathAtDistance(path, lookaheadS)

  // Detect gear shift cusp (transition from D -> R) and slow smoothly before shifting
  const gearShiftAhead = lookaheadSample && currentSample && lookaheadSample.gear !== currentSample.gear
  const remaining = totalS - currentS

  // Target speed profile (m/s)
  let targetSpeed = currentSample.gear === 'R' ? 1.55 : 2.65
  if (currentSample.phase === 'aligning') {
    targetSpeed = 1.05
  }
  if (gearShiftAhead) {
    targetSpeed = 0.45
  }
  if (remaining < 1.6) {
    targetSpeed = Math.max(0.32, (remaining / 1.6) * 1.15)
  }

  // Smooth acceleration / deceleration
  const accel = 2.4
  const decel = 3.2
  const absSpeed = Math.abs(state.speed)
  let nextAbsSpeed = absSpeed
  let braking = false

  if (absSpeed < targetSpeed) {
    nextAbsSpeed = Math.min(targetSpeed, absSpeed + accel * scaledDt)
  } else if (absSpeed > targetSpeed) {
    nextAbsSpeed = Math.max(targetSpeed, absSpeed - decel * scaledDt)
    braking = true
  }

  const ds = nextAbsSpeed * scaledDt
  const nextS = Math.min(totalS, currentS + ds)
  const nextSample = samplePathAtDistance(path, nextS)

  // Safety collision guard: never advance into an unsafe pose
  if (!isPoseSafe(nextSample, obstacles, 0.02)) {
    return {
      ...state,
      speed: 0,
      braking: true,
      phase: 'hold',
    }
  }

  // Compute physical bicycle steering angle from path curvature: delta = atan(L * k)
  const desiredSteer = Math.max(
    -MAX_STEER_ANGLE,
    Math.min(MAX_STEER_ANGLE, Math.atan(WHEELBASE * (nextSample.curvature ?? 0)))
  )
  const nextSteer = lerp(state.steerAngle, desiredSteer, Math.min(1, scaledDt * 6.5))

  // Wheel spin matches signed motion direction
  const signedDist = nextSample.gear === 'R' ? -ds : ds
  const nextWheelSpin = state.wheelSpin + signedDist / WHEEL_RADIUS

  const isComplete = nextS >= totalS - 0.03
  if (isComplete) {
    const end = path.waypoints[path.waypoints.length - 1]
    return {
      ...state,
      x: end.x,
      z: end.z,
      heading: end.heading,
      speed: 0,
      steerAngle: 0,
      wheelSpin: nextWheelSpin,
      gear: 'P',
      phase: 'parked',
      progress: 1,
      distanceTraveled: totalS,
      braking: true,
      waypointIndex: path.waypoints.length - 1,
    }
  }

  return {
    ...state,
    x: nextSample.x,
    z: nextSample.z,
    heading: nextSample.heading,
    speed: nextSample.gear === 'R' ? -nextAbsSpeed : nextAbsSpeed,
    steerAngle: nextSteer,
    wheelSpin: nextWheelSpin,
    gear: nextSample.gear,
    phase: nextSample.phase,
    progress: nextS / totalS,
    distanceTraveled: nextS,
    braking,
    waypointIndex: nextSample.index,
  }
}

export function formatSpeedKmh(speedMs) {
  return (Math.abs(speedMs) * 3.6).toFixed(1)
}

export { LOT_CONFIG }
