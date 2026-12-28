export default function ControlPanel({
  status,
  pathValid,
  speedMultiplier,
  showSensors,
  showTrajectory,
  showDebug,
  showHazardCones,
  pedestrianEnabled,
  placeConeMode,
  customConeCount,
  availableSpaces,
  selectedSpaceId,
  onSelectSpace,
  onStart,
  onPause,
  onResume,
  onReset,
  onSpeedChange,
  onToggleSensors,
  onToggleTrajectory,
  onToggleDebug,
  onToggleHazardCones,
  onTogglePedestrian,
  onTogglePlaceCone,
  onClearCustomCones,
}) {
  const isIdle = status === 'ready'
  const isRunning =
    status === 'approaching' ||
    status === 'reversing' ||
    status === 'aligning' ||
    status === 'yielding'
  const isPaused = status === 'paused' || status === 'hold'
  const isParked = status === 'parked'

  return (
    <aside className="panel control-panel" aria-label="Simulation controls">
      <div className="panel-header">
        <span className="panel-title">CONTROL</span>
        <span className="kbd-hint">Space · R</span>
      </div>

      {/* Target Bay Selector */}
      <div className="control-section">
        <div className="label-row">
          <span className="field-label">Target Bay</span>
          <span className="mono-meta">{availableSpaces.length} open</span>
        </div>
        <div className="bay-pills">
          {availableSpaces.map((space) => (
            <button
              key={space.id}
              type="button"
              className={`bay-pill ${selectedSpaceId === space.id ? 'active' : ''}`}
              disabled={!isIdle}
              onClick={() => onSelectSpace(space.id)}
              title={isIdle ? `Select bay ${space.id}` : 'Reset to change bay'}
            >
              {space.id}
            </button>
          ))}
        </div>
      </div>

      {/* Primary actions */}
      <div className="btn-group">
        <button
          type="button"
          className={`btn btn-primary ${!pathValid ? 'btn-blocked' : ''}`}
          onClick={onStart}
          disabled={!isIdle || !selectedSpaceId || !pathValid}
        >
          {!pathValid ? 'No Feasible Path' : isParked ? 'Parked' : 'Start Parking'}
        </button>

        <div className="btn-row">
          {isPaused ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onResume}
              disabled={isParked}
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onPause}
              disabled={!isRunning}
            >
              Pause
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onReset}
            disabled={isIdle}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Interactive Obstacle Placement */}
      <div className="control-section obstacle-tools">
        <div className="btn-row">
          <button
            type="button"
            className={`btn btn-tool ${placeConeMode ? 'active' : ''}`}
            disabled={!isIdle}
            onClick={onTogglePlaceCone}
            title="Click the asphalt to drop a cone; click a placed cone to remove"
          >
            {placeConeMode ? 'Done Placing' : '+ Place Cone'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={!isIdle || customConeCount === 0}
            onClick={onClearCustomCones}
          >
            Clear ({customConeCount})
          </button>
        </div>
      </div>

      {/* Speed slider */}
      <div className="control-section">
        <div className="label-row">
          <span className="field-label">Time Scale</span>
          <span className="field-value mono">
            {speedMultiplier.toFixed(2).replace(/\.00$/, '.0')}×
          </span>
        </div>
        <input
          type="range"
          min="0.5"
          max="2.5"
          step="0.25"
          value={speedMultiplier}
          onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
          className="slider"
          aria-label="Simulation speed"
        />
      </div>

      {/* Layers & Scenario Toggles */}
      <div className="toggle-list">
        <label className="toggle-row">
          <span className="toggle-label">Sensors</span>
          <input type="checkbox" checked={showSensors} onChange={onToggleSensors} className="toggle-input" />
          <span className="toggle-track" />
        </label>

        <label className="toggle-row">
          <span className="toggle-label">
            Trajectory
            <span className="legend-swatches">
              <i className="sw sw-d" title="Forward (D)" />
              <i className="sw sw-r" title="Reverse (R)" />
            </span>
          </span>
          <input type="checkbox" checked={showTrajectory} onChange={onToggleTrajectory} className="toggle-input" />
          <span className="toggle-track" />
        </label>

        <label className="toggle-row">
          <span className="toggle-label">
            Planner Debug
            <span className="legend-swatches">
              <i className="sw sw-rej" title="Rejected SAT collisions" />
            </span>
          </span>
          <input type="checkbox" checked={showDebug} onChange={onToggleDebug} className="toggle-input" />
          <span className="toggle-track" />
        </label>

        <label className="toggle-row">
          <span className="toggle-label">Pedestrian</span>
          <input type="checkbox" checked={pedestrianEnabled} onChange={onTogglePedestrian} className="toggle-input" />
          <span className="toggle-track" />
        </label>

        <label className="toggle-row">
          <span className="toggle-label">Hazard Cones</span>
          <input
            type="checkbox"
            checked={showHazardCones}
            onChange={onToggleHazardCones}
            disabled={!isIdle}
            className="toggle-input"
          />
          <span className="toggle-track" />
        </label>
      </div>
    </aside>
  )
}
