# AutoPark — Autonomous 3D Parking Simulator

**Live Demo:** https://alvinmutie.github.io/autopark-3d-simulation/

An interactive 3D motion-planning and parking simulator built with **React**, **Vite**, **Three.js (0.188)**, **TSL (`three/tsl` / `three/webgpu`)**, and **React Three Fiber**.

Runs 100% locally in the browser with no backend, external textures, or API keys.

## What Makes It Work

- **Space Detection & Scoring** (`src/simulation/parkingLogic.js`) — Evaluates all 12 parking bays against live vehicle/obstacle bounding boxes, adjacent clearance margins, and EV charger availability.
- **Reverse-Perpendicular Pathfinding** (`src/simulation/pathfinding.js`) — Samples candidate turning radii and entry offsets (smooth S-curve approach → constant-radius reverse arc → straight bay alignment), checking every pose with **Separating Axis Theorem (SAT) oriented bounding box (OBB)** collision tests.
- **Planner Debug Overlay** (`D`) — Visualizes rejected colliding candidate curves (red), valid runners-up (slate), and the winning path’s swept vehicle chassis footprints.
- **Interactive Obstacle Stress-Testing** — Click **`+ Place Cone`** to drop traffic cones anywhere on the asphalt and watch the planner immediately reroute or report `No Feasible Path` if blocked.
- **Dynamic Pedestrian Yielding** — Toggle **`Pedestrian`** to trigger real corridor-based deceleration (`YIELDING`) and automatic resume once the crosswalk clears.
- **Cross-Browser TSL Shaders** (`src/shaders/tslMaterials.js`) — World-space procedural asphalt, Fresnel clearcoat EV paint, animated trajectory pulse ribbons, and a radial radar sweep rendered via `WebGPURenderer` with automatic **WebGL2 fallback**.
- **Day / Dusk Architectural Lighting** (`L`) — Real lot lamp pools, headlight illumination, glowing EV chargers, and grounded context (connecting west access road, north sidewalk overhang, crosswalk).

## Controls & Shortcuts

| Action | Control / Key |
| --- | --- |
| Start / Pause / Resume | `Space` |
| Reset vehicle | `R` |
| Camera presets (`Iso`, `Top`, `Chase`) | `1` / `2` / `3` |
| Toggle Planner Debug overlay | `D` |
| Toggle Day / Dusk lighting | `L` |
| Select target bay | Click any open bay in 3D or bay pills |
| Place / remove custom cones | `+ Place Cone` then click asphalt (click cone to remove) |

## Project Structure

```text
src/
  components/
    ParkingLot.jsx      # TSL asphalt, road/building context, crosswalk, markings
    ParkingSpace.jsx    # Interactive parking bays & wheel stops
    Vehicle.jsx         # Sculpted procedural EVs, steering wheels, lights, LiDAR dome
    Obstacles.jsx       # Parked cars, EV chargers, bollards, cart corral, cones, pedestrian
    Sensors.jsx         # TSL radial sweep & live 4-sector proximity arcs
    Trajectory.jsx      # Crisp CAD path ribbons & Planner Debug OBB overlay
  shaders/
    tslMaterials.js     # Reusable Three.js TSL node materials (WebGPU + WebGL2)
  simulation/
    parkingLayout.js    # Lot dimensions, 12 bays, parked vehicles, static/hazard props
    parkingLogic.js     # Space detection, scoring, and obstacle aggregation
    pathfinding.js      # Curve generation, SAT OBB collision checks, debug summary
    vehicleMovement.js  # Kinematics, steering angle, wheel spin, pedestrian yielding
  ui/
    ControlPanel.jsx    # Simulation, obstacle, layer, and speed controls
    Statistics.jsx      # Monospace engineering telemetry & live SVG sparkline
```

## Running Locally

```bash
npm install
npm run dev
```

*(On Windows PowerShell with restricted script policies, use `npm.cmd run dev` and `npm.cmd run build`.)*
