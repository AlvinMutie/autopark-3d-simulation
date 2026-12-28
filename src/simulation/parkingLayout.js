// Shared parking lot dimensions and expanded 12-bay layout configuration.
// Coordinate convention: Y is up, ground surface is Y = 0.
// Vehicle local forward axis is +Z (heading = 0 faces +Z, PI/2 faces +X).

export const LOT_CONFIG = {
  width: 30,
  depth: 18,
  curbWidth: 0.45,
  curbHeight: 0.14,
  bayWidth: 2.7,
  bayLength: 5.2,
  lineWidth: 0.11,
  aisleWidth: 5.8,
  vehicleLength: 4.48,
  vehicleWidth: 1.88,
}

// 12 parking spaces: 6 on the North row (A1-A6), 6 on the South row (B1-B6).
export const PARKING_SPACES = [
  // North row (parked facing South +Z, backed into bay)
  { id: 'A1', row: 'north', x: -6.75, z: -5.5, rotation: 0, occupied: true },
  { id: 'A2', row: 'north', x: -4.05, z: -5.5, rotation: 0, occupied: false, hasCharger: true },
  { id: 'A3', row: 'north', x: -1.35, z: -5.5, rotation: 0, occupied: true },
  { id: 'A4', row: 'north', x: 1.35, z: -5.5, rotation: 0, occupied: true },
  { id: 'A5', row: 'north', x: 4.05, z: -5.5, rotation: 0, occupied: false, hasCharger: true },
  { id: 'A6', row: 'north', x: 6.75, z: -5.5, rotation: 0, occupied: true },
  // South row (parked facing North -Z, backed into bay)
  { id: 'B1', row: 'south', x: -6.75, z: 5.5, rotation: Math.PI, occupied: true },
  { id: 'B2', row: 'south', x: -4.05, z: 5.5, rotation: Math.PI, occupied: false },
  { id: 'B3', row: 'south', x: -1.35, z: 5.5, rotation: Math.PI, occupied: false },
  { id: 'B4', row: 'south', x: 1.35, z: 5.5, rotation: Math.PI, occupied: true },
  { id: 'B5', row: 'south', x: 4.05, z: 5.5, rotation: Math.PI, occupied: true },
  { id: 'B6', row: 'south', x: 6.75, z: 5.5, rotation: Math.PI, occupied: false },
]

// 7 stationary vehicles occupying marked bays.
export const PARKED_VEHICLES = [
  { id: 'car-a1', spaceId: 'A1', x: -6.75, z: -5.55, rotation: 0, color: '#3b556e', variant: 'sedan' },
  { id: 'car-a3', spaceId: 'A3', x: -1.35, z: -5.55, rotation: 0, color: '#2b2f36', variant: 'suv' },
  { id: 'car-a4', spaceId: 'A4', x: 1.35, z: -5.55, rotation: 0, color: '#a8afb8', variant: 'sedan' },
  { id: 'car-a6', spaceId: 'A6', x: 6.75, z: -5.55, rotation: 0, color: '#223047', variant: 'suv' },
  { id: 'car-b1', spaceId: 'B1', x: -6.75, z: 5.55, rotation: Math.PI, color: '#6b2d38', variant: 'sedan' },
  { id: 'car-b4', spaceId: 'B4', x: 1.35, z: 5.55, rotation: Math.PI, color: '#38524a', variant: 'suv' },
  { id: 'car-b5', spaceId: 'B5', x: 4.05, z: 5.55, rotation: Math.PI, color: '#4f5561', variant: 'sedan' },
]

// EV charging pedestals along the north curb apron (behind A2 & A5).
export const EV_CHARGERS = [
  { id: 'chg-a2', x: -4.05, z: -8.35 },
  { id: 'chg-a5', x: 4.05, z: -8.35 },
]

// Realistic static lot obstacles (included in collision & proximity sensor checks).
export const STATIC_OBSTACLES = [
  { id: 'cart-corral', type: 'corral', x: 11.4, z: -5.4, rotation: 0, width: 2.1, length: 3.4 },
  { id: 'bollard-e1', type: 'bollard', x: 9.8, z: -3.2, rotation: 0, width: 0.36, length: 0.36 },
  { id: 'bollard-e2', type: 'bollard', x: 9.8, z: 3.2, rotation: 0, width: 0.36, length: 0.36 },
  { id: 'bollard-e3', type: 'bollard', x: 11.4, z: 5.4, rotation: 0, width: 0.42, length: 0.42 },
  { id: 'bollard-w1', type: 'bollard', x: -10.2, z: -3.15, rotation: 0, width: 0.36, length: 0.36 },
  { id: 'bollard-w2', type: 'bollard', x: -10.2, z: 3.15, rotation: 0, width: 0.36, length: 0.36 },
]

// Toggleable hazard traffic cones (participate in live pathfinding & radar warnings).
export const HAZARD_CONES = [
  { id: 'cone-1', type: 'cone', x: -6.85, z: 2.75, rotation: 0, width: 0.46, length: 0.46 },
  { id: 'cone-2', type: 'cone', x: 1.55, z: -2.75, rotation: 0, width: 0.46, length: 0.46 },
  { id: 'cone-3', type: 'cone', x: 10.6, z: 1.85, rotation: 0, width: 0.46, length: 0.46 },
  { id: 'cone-4', type: 'cone', x: -8.6, z: -2.45, rotation: 0, width: 0.46, length: 0.46 },
]

// Initial position and heading of the autonomous simulation vehicle.
export const EGO_START = {
  x: -11.8,
  z: 0.15,
  rotation: Math.PI / 2, // Facing +X along the driving lane
}

// Perimeter light poles (seated cleanly on the outer concrete apron behind the curb).
export const LIGHT_POLES = [
  { id: 'lp-nw', x: -14.2, z: -9.75, rotation: 0 },
  { id: 'lp-nc', x: 0, z: -9.75, rotation: 0 },
  { id: 'lp-ne', x: 14.2, z: -9.75, rotation: 0 },
  { id: 'lp-sw', x: -14.2, z: 9.75, rotation: Math.PI },
  { id: 'lp-sc', x: 0, z: 9.75, rotation: Math.PI },
  { id: 'lp-se', x: 14.2, z: 9.75, rotation: Math.PI },
]
