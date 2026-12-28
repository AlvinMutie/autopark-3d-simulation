import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three/webgpu'
import ParkingLot from './components/ParkingLot'
import Vehicle from './components/Vehicle'
import Obstacles from './components/Obstacles'
import Sensors from './components/Sensors'
import Trajectory from './components/Trajectory'
import ControlPanel from './ui/ControlPanel'
import Statistics from './ui/Statistics'
import { EGO_START } from './simulation/parkingLayout'
import {
  detectParkingSpaces,
  getParkingStats,
  getVehicleObstacles,
  selectBestSpace,
} from './simulation/parkingLogic'
import { calculateParkingPath, computeSensorReadings } from './simulation/pathfinding'
import { createInitialVehicleState, stepVehicle } from './simulation/vehicleMovement'

const CAMERA_PRESETS = {
  iso: { pos: [8, 17, 19], target: [-0.5, 0, 0], label: 'Iso' },
  top: { pos: [-0.5, 34, 0.2], target: [-0.5, 0, 0], label: 'Top' },
  chase: { pos: null, target: null, label: 'Chase' },
}

function CameraRig({ preset, vehicleState, transitionId }) {
  const { camera } = useThree()
  const controlsRef = useRef(null)
  const activeTransitionRef = useRef(null)
  const goalPos = useMemo(() => new THREE.Vector3(), [])
  const goalTarget = useMemo(() => new THREE.Vector3(), [])

  if (activeTransitionRef.current !== transitionId) {
    activeTransitionRef.current = transitionId
  }

  useFrame((_, delta) => {
    const controls = controlsRef.current
    if (!controls) return
    const lerpSpeed = Math.min(1, delta * 4.5)

    if (preset === 'chase') {
      const fx = Math.sin(vehicleState.heading)
      const fz = Math.cos(vehicleState.heading)
      goalPos.set(vehicleState.x - fx * 9.5, 5.2, vehicleState.z - fz * 9.5)
      goalTarget.set(vehicleState.x + fx * 1.5, 0.8, vehicleState.z + fz * 1.5)
      camera.position.lerp(goalPos, lerpSpeed)
      controls.target.lerp(goalTarget, lerpSpeed)
      controls.update()
      return
    }

    if (activeTransitionRef.current && transitionId > 0) {
      const p = CAMERA_PRESETS[preset]
      if (!p?.pos) return
      goalPos.set(p.pos[0], p.pos[1], p.pos[2])
      goalTarget.set(p.target[0], p.target[1], p.target[2])
      camera.position.lerp(goalPos, lerpSpeed)
      controls.target.lerp(goalTarget, lerpSpeed)
      controls.update()
      if (camera.position.distanceTo(goalPos) < 0.08) {
        activeTransitionRef.current = null
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      minDistance={7}
      maxDistance={52}
      maxPolarAngle={Math.PI / 2 - 0.08}
      onStart={() => {
        activeTransitionRef.current = null
      }}
    />
  )
}

function SimulationRunner({
  isRunning,
  path,
  speedMultiplier,
  obstacles,
  pedestrianEnabled,
  stateRef,
  pedRef,
  onTick,
}) {
  const uiTimerRef = useRef(0)
  const pedPhaseRef = useRef(0)

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    // Move dynamic crossing pedestrian along West crosswalk (x = -8.6),
    // pausing cleanly instead of ever phasing through the ego vehicle.
    const ped = pedRef.current
    if (pedestrianEnabled) {
      const prev = stateRef.current
      const nextPhase = pedPhaseRef.current + dt * 0.52 * speedMultiplier
      const candidateZ = Math.sin(nextPhase) * 3.8
      const egoOccupyingCrosswalk =
        Math.abs(prev.x - -8.6) < 2.95 && Math.abs(prev.z - candidateZ) < 1.55

      if (!egoOccupyingCrosswalk) {
        pedPhaseRef.current = nextPhase
        ped.z = candidateZ
      }
      ped.active = true
      ped.x = -8.6
    } else {
      ped.active = false
    }

    if (!isRunning || !path || !path.valid) return

    const prev = stateRef.current
    const next = stepVehicle(
      prev,
      path,
      dt,
      speedMultiplier,
      obstacles,
      pedestrianEnabled ? ped : null
    )
    stateRef.current = next

    uiTimerRef.current += dt
    const phaseChanged = next.phase !== prev.phase || next.gear !== prev.gear
    if (phaseChanged || uiTimerRef.current >= 0.025) {
      uiTimerRef.current = 0
      onTick(next, { ...ped })
    }
  })

  return null
}

function Scene({
  spaces,
  obstacles,
  selectedSpace,
  path,
  vehicleState,
  dynamicPedestrian,
  stateRef,
  pedRef,
  isRunning,
  speedMultiplier,
  showSensors,
  showTrajectory,
  showDebug,
  showHazardCones,
  customCones,
  pedestrianEnabled,
  placeConeMode,
  isDusk,
  sensorReadings,
  canSelectSpace,
  cameraPreset,
  cameraTransitionId,
  onSelectSpace,
  onPlaceCone,
  onRemoveCustomCone,
  onTick,
}) {
  const isParked = vehicleState.phase === 'parked'
  const bg = isDusk ? '#0e1624' : '#e6ebf0'

  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 50, 102]} />

      {/* Day vs Dusk architectural lighting (WebGPU + WebGL2 safe) */}
      <ambientLight intensity={isDusk ? 0.22 : 0.5} color={isDusk ? '#8da6c9' : '#eef3f8'} />
      <hemisphereLight
        args={isDusk ? ['#3b4f73', '#151b26', 0.42] : ['#f8fbff', '#72808e', 0.88]}
      />
      <directionalLight
        position={[15, 23, 12]}
        intensity={isDusk ? 0.52 : 2.1}
        color={isDusk ? '#9dbce8' : '#fff8eb'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={17}
        shadow-camera-bottom={-17}
        shadow-camera-near={2}
        shadow-camera-far={62}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      <directionalLight
        position={[-14, 11, -11]}
        intensity={isDusk ? 0.22 : 0.62}
        color={isDusk ? '#4f6d9a' : '#b5d3f5'}
      />

      <SimulationRunner
        isRunning={isRunning}
        path={path}
        speedMultiplier={speedMultiplier}
        obstacles={obstacles}
        pedestrianEnabled={pedestrianEnabled}
        stateRef={stateRef}
        pedRef={pedRef}
        onTick={onTick}
      />

      <ParkingLot
        spaces={spaces}
        selectedSpaceId={selectedSpace?.id ?? null}
        parkedSpaceId={isParked ? selectedSpace?.id ?? null : null}
        canSelectSpace={canSelectSpace}
        placeConeMode={placeConeMode}
        isDusk={isDusk}
        onSelectSpace={onSelectSpace}
        onPlaceCone={onPlaceCone}
      />
      <Obstacles
        showHazardCones={showHazardCones}
        customCones={customCones}
        onRemoveCustomCone={onRemoveCustomCone}
        dynamicPedestrian={dynamicPedestrian}
        isDusk={isDusk}
      />

      <Trajectory
        path={path}
        targetSpace={selectedSpace}
        visible={showTrajectory}
        showDebug={showDebug}
        progress={vehicleState.progress}
      />

      <Sensors
        pose={{ x: vehicleState.x, z: vehicleState.z, heading: vehicleState.heading }}
        readings={sensorReadings}
        visible={showSensors}
      />

      <Vehicle
        position={[vehicleState.x, 0, vehicleState.z]}
        rotation={vehicleState.heading}
        color="#f5f7fa"
        isEgo
        variant="sedan"
        steerAngle={vehicleState.steerAngle}
        wheelSpin={vehicleState.wheelSpin}
        gear={vehicleState.gear}
        braking={vehicleState.braking}
        parkedComplete={isParked}
        isSimActive={isRunning}
        isDusk={isDusk}
      />

      <CameraRig
        preset={cameraPreset}
        vehicleState={vehicleState}
        transitionId={cameraTransitionId}
      />
    </>
  )
}

export default function App() {
  const [showHazardCones, setShowHazardCones] = useState(true)
  const [customCones, setCustomCones] = useState([])
  const [placeConeMode, setPlaceConeMode] = useState(false)
  const [pedestrianEnabled, setPedestrianEnabled] = useState(false)
  const [isDusk, setIsDusk] = useState(false)
  const [showDebug, setShowDebug] = useState(false)

  const obstacles = useMemo(
    () => getVehicleObstacles(showHazardCones, customCones),
    [showHazardCones, customCones]
  )
  const spaces = useMemo(() => detectParkingSpaces(undefined, obstacles), [obstacles])
  const availableSpaces = useMemo(() => spaces.filter((s) => s.available), [spaces])
  const stats = useMemo(() => getParkingStats(spaces), [spaces])

  const initialAutoSpace = useMemo(
    () =>
      selectBestSpace(
        spaces,
        { x: EGO_START.x, z: EGO_START.z, heading: EGO_START.rotation },
        obstacles
      ),
    [spaces, obstacles]
  )

  const [selectedSpaceId, setSelectedSpaceId] = useState(initialAutoSpace?.id ?? null)
  const [vehicleState, setVehicleState] = useState(() => createInitialVehicleState(EGO_START))
  const [dynamicPed, setDynamicPed] = useState({ active: false, x: -8.6, z: 3.4 })
  const [history, setHistory] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [speedMultiplier, setSpeedMultiplier] = useState(1.0)
  const [showSensors, setShowSensors] = useState(true)
  const [showTrajectory, setShowTrajectory] = useState(true)
  const [backendLabel, setBackendLabel] = useState('INIT')
  const [cameraPreset, setCameraPreset] = useState('iso')
  const [cameraTransitionId, setCameraTransitionId] = useState(0)
  const [showInfo, setShowInfo] = useState(false)

  const stateRef = useRef(vehicleState)
  const pedRef = useRef(dynamicPed)
  const coneCounterRef = useRef(1)

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId) ?? initialAutoSpace,
    [spaces, selectedSpaceId, initialAutoSpace]
  )

  const path = useMemo(() => {
    if (!selectedSpace) return null
    return calculateParkingPath(
      { x: EGO_START.x, z: EGO_START.z, heading: EGO_START.rotation },
      selectedSpace,
      obstacles
    )
  }, [selectedSpace, obstacles])

  const sensorReadings = useMemo(
    () =>
      computeSensorReadings(
        { x: vehicleState.x, z: vehicleState.z, heading: vehicleState.heading },
        obstacles
      ),
    [vehicleState.x, vehicleState.z, vehicleState.heading, obstacles]
  )

  const handleTick = useCallback((nextState, nextPed) => {
    setVehicleState(nextState)
    if (nextPed) setDynamicPed(nextPed)
    setHistory((prev) => {
      const updated = [...prev, { steer: nextState.steerAngle, speed: nextState.speed }]
      return updated.length > 80 ? updated.slice(updated.length - 80) : updated
    })
    if (nextState.phase === 'parked' || nextState.phase === 'hold') {
      setIsRunning(false)
    }
  }, [])

  const handleSelectSpace = useCallback(
    (spaceId) => {
      if (vehicleState.phase !== 'ready' || placeConeMode) return
      setSelectedSpaceId(spaceId)
    },
    [vehicleState.phase, placeConeMode]
  )

  const handlePlaceCone = useCallback((x, z) => {
    if (vehicleState.phase !== 'ready') return
    // Keep cones neatly inside the lot and away from the ego vehicle's spawn footprint
    if (Math.abs(x) > 13.8 || Math.abs(z) > 8.2) return
    if (Math.hypot(x - EGO_START.x, z - EGO_START.z) < 2.8) return
    const id = `custom-cone-${coneCounterRef.current++}`
    setCustomCones((prev) => [
      ...prev,
      { id, type: 'cone', x, z, rotation: 0, width: 0.46, length: 0.46 },
    ])
  }, [vehicleState.phase])

  const handleRemoveCustomCone = useCallback((coneId) => {
    if (vehicleState.phase !== 'ready') return
    setCustomCones((prev) => prev.filter((c) => c.id !== coneId))
  }, [vehicleState.phase])

  const handleStart = useCallback(() => {
    if (!path || !path.valid || vehicleState.phase !== 'ready') return
    setPlaceConeMode(false)
    setHistory([])
    const started = {
      ...stateRef.current,
      phase: 'approaching',
      gear: 'D',
      braking: false,
    }
    stateRef.current = started
    setVehicleState(started)
    setIsRunning(true)
  }, [path, vehicleState.phase])

  const handlePause = useCallback(() => {
    setIsRunning(false)
    const paused = { ...stateRef.current, phase: 'paused', speed: 0, braking: true }
    stateRef.current = paused
    setVehicleState(paused)
  }, [])

  const handleResume = useCallback(() => {
    if (!path || !path.valid || vehicleState.phase === 'parked') return
    const resumed = {
      ...stateRef.current,
      phase: stateRef.current.gear === 'R' ? 'reversing' : 'approaching',
      braking: false,
    }
    stateRef.current = resumed
    setVehicleState(resumed)
    setIsRunning(true)
  }, [path, vehicleState.phase])

  const handleReset = useCallback(() => {
    setIsRunning(false)
    setHistory([])
    const reset = createInitialVehicleState(EGO_START)
    stateRef.current = reset
    setVehicleState(reset)
  }, [])

  const handleCameraPreset = useCallback((presetKey) => {
    setCameraPreset(presetKey)
    setCameraTransitionId((id) => id + 1)
  }, [])

  // Keyboard shortcuts: Space (play/pause), R (reset), 1/2/3 (camera), D (debug), L (day/dusk)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT') return
      if (e.code === 'Space') {
        e.preventDefault()
        if (vehicleState.phase === 'ready') handleStart()
        else if (vehicleState.phase === 'paused' || vehicleState.phase === 'hold') handleResume()
        else if (isRunning) handlePause()
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset()
      } else if (e.key === '1') {
        handleCameraPreset('iso')
      } else if (e.key === '2') {
        handleCameraPreset('top')
      } else if (e.key === '3') {
        handleCameraPreset('chase')
      } else if (e.key === 'd' || e.key === 'D') {
        setShowDebug((v) => !v)
      } else if (e.key === 'l' || e.key === 'L') {
        setIsDusk((v) => !v)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [vehicleState.phase, isRunning, handleStart, handlePause, handleResume, handleReset, handleCameraPreset])

  return (
    <div className={`app-container ${isDusk ? 'theme-dusk' : ''}`}>
      {/* Minimal Swiss technical header */}
      <header className="brand-badge">
        <div className="brand-row">
          <span className="brand-mark" />
          <h1>AutoPark</h1>
          <button
            type="button"
            className="header-btn"
            onClick={() => setIsDusk((v) => !v)}
            title="Toggle Day/Dusk (L)"
          >
            {isDusk ? 'Day' : 'Dusk'}
          </button>
          <button
            type="button"
            className="header-btn"
            onClick={() => setShowInfo((v) => !v)}
            aria-label="About AutoPark"
            title="Architecture & controls"
          >
            Info
          </button>
        </div>
        <p className="brand-sub">TSL · {backendLabel} · 12-Bay Sim</p>
      </header>

      {showInfo && (
        <div className="info-modal" role="dialog" aria-label="About AutoPark">
          <div className="info-modal-header">
            <strong>Architecture</strong>
            <button type="button" className="info-close" onClick={() => setShowInfo(false)}>
              ×
            </button>
          </div>
          <p>
            Browser-only autonomous parking simulator using{' '}
            <strong>Three.js 0.188</strong>, <strong>TSL</strong> node shaders
            (WebGPU with automatic WebGL2 fallback), and{' '}
            <strong>React Three Fiber</strong>.
          </p>
          <ul className="info-list">
            <li>
              <strong>Planner Debug (D):</strong> Renders rejected colliding
              curves (red), runners-up (slate), and swept OBB footprints.
            </li>
            <li>
              <strong>Interactive Obstacles:</strong> Click <em>+ Place Cone</em>{' '}
              to drop cones on the asphalt and watch live replanning or
              infeasibility detection.
            </li>
            <li>
              <strong>Dynamic Yielding:</strong> Enable <em>Pedestrian</em> to
              trigger real corridor yielding and automatic resume.
            </li>
            <li>
              <strong>Shortcuts:</strong> Space · R · 1/2/3 · D · L
            </li>
          </ul>
          <p className="info-note">
            Educational motion-planning visualization. Runs 100% locally.
          </p>
        </div>
      )}

      {/* Telemetry panel */}
      <Statistics
        stats={stats}
        vehicleState={vehicleState}
        path={path}
        selectedSpaceId={selectedSpace?.id ?? null}
        closestObstacleDist={sensorReadings.closestOverall}
        history={history}
      />

      {/* Controls panel */}
      <ControlPanel
        status={vehicleState.phase}
        pathValid={path ? path.valid : false}
        speedMultiplier={speedMultiplier}
        showSensors={showSensors}
        showTrajectory={showTrajectory}
        showDebug={showDebug}
        showHazardCones={showHazardCones}
        pedestrianEnabled={pedestrianEnabled}
        placeConeMode={placeConeMode}
        customConeCount={customCones.length}
        availableSpaces={availableSpaces}
        selectedSpaceId={selectedSpace?.id ?? null}
        onSelectSpace={handleSelectSpace}
        onStart={handleStart}
        onPause={handlePause}
        onResume={handleResume}
        onReset={handleReset}
        onSpeedChange={setSpeedMultiplier}
        onToggleSensors={() => setShowSensors((v) => !v)}
        onToggleTrajectory={() => setShowTrajectory((v) => !v)}
        onToggleDebug={() => setShowDebug((v) => !v)}
        onToggleHazardCones={() => setShowHazardCones((v) => !v)}
        onTogglePedestrian={() => setPedestrianEnabled((v) => !v)}
        onTogglePlaceCone={() => setPlaceConeMode((v) => !v)}
        onClearCustomCones={() => setCustomCones([])}
      />

      {/* Camera preset bar */}
      <div className="camera-presets" role="group" aria-label="Camera views">
        {Object.entries(CAMERA_PRESETS).map(([key, cfg]) => (
          <button
            key={key}
            type="button"
            className={`cam-pill ${cameraPreset === key ? 'active' : ''}`}
            onClick={() => handleCameraPreset(key)}
          >
            {cfg.label}
          </button>
        ))}
      </div>

      {/* Completion banner */}
      {vehicleState.phase === 'parked' && selectedSpace && (
        <div className="complete-banner" role="status">
          <span className="complete-check">✓</span>
          <span>
            Bay <strong>{selectedSpace.id}</strong> complete
            {selectedSpace.hasCharger ? ' · EV Ready' : ''}
          </span>
        </div>
      )}

      <div className="camera-hint">1 Iso · 2 Top · 3 Chase · D Debug · L Light</div>

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [8, 17, 19], fov: 30, near: 0.5, far: 150 }}
        gl={async (props) => {
          const renderer = new THREE.WebGPURenderer({
            ...props,
            antialias: true,
          })
          await renderer.init()
          const isWebGPU = Boolean(renderer.backend?.isWebGPUBackend)
          setBackendLabel(isWebGPU ? 'WEBGPU' : 'WEBGL2')
          return renderer
        }}
      >
        <Scene
          spaces={spaces}
          obstacles={obstacles}
          selectedSpace={selectedSpace}
          path={path}
          vehicleState={vehicleState}
          dynamicPedestrian={pedestrianEnabled ? dynamicPed : null}
          stateRef={stateRef}
          pedRef={pedRef}
          isRunning={isRunning}
          speedMultiplier={speedMultiplier}
          showSensors={showSensors}
          showTrajectory={showTrajectory}
          showDebug={showDebug}
          showHazardCones={showHazardCones}
          customCones={customCones}
          pedestrianEnabled={pedestrianEnabled}
          placeConeMode={placeConeMode}
          isDusk={isDusk}
          sensorReadings={sensorReadings}
          canSelectSpace={vehicleState.phase === 'ready' && !placeConeMode}
          cameraPreset={cameraPreset}
          cameraTransitionId={cameraTransitionId}
          onSelectSpace={handleSelectSpace}
          onPlaceCone={handlePlaceCone}
          onRemoveCustomCone={handleRemoveCustomCone}
          onTick={handleTick}
        />
      </Canvas>
    </div>
  )
}
