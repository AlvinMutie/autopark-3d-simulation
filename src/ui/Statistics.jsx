import { formatSpeedKmh } from '../simulation/vehicleMovement'

const STATUS_META = {
  ready: { label: 'READY', tone: 'neutral' },
  approaching: { label: 'APPROACH', tone: 'info' },
  reversing: { label: 'REVERSE', tone: 'warning' },
  aligning: { label: 'ALIGN', tone: 'warning' },
  yielding: { label: 'YIELDING', tone: 'danger' },
  paused: { label: 'PAUSED', tone: 'neutral' },
  hold: { label: 'HOLD', tone: 'danger' },
  parked: { label: 'PARKED', tone: 'success' },
  infeasible: { label: 'NO PATH', tone: 'danger' },
}

function Sparkline({ history }) {
  const w = 216
  const h = 38
  if (!history || history.length < 2) {
    return (
      <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} className="spark-grid" />
        <text x={w / 2} y={h / 2 + 3} textAnchor="middle" className="spark-empty">
          awaiting motion
        </text>
      </svg>
    )
  }

  const maxSteer = 0.65
  const maxSpeed = 3.0
  const steerPts = history
    .map((pt, i) => {
      const x = (i / (history.length - 1)) * w
      const y = h / 2 - (pt.steer / maxSteer) * (h * 0.42)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  const speedPts = history
    .map((pt, i) => {
      const x = (i / (history.length - 1)) * w
      const y = h - 3 - (Math.min(Math.abs(pt.speed), maxSpeed) / maxSpeed) * (h - 6)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} aria-label="Steering and speed trace">
      <line x1="0" y1={h / 2} x2={w} y2={h / 2} className="spark-grid" />
      <polyline points={speedPts} fill="none" className="spark-speed" />
      <polyline points={steerPts} fill="none" className="spark-steer" />
    </svg>
  )
}

export default function Statistics({
  stats,
  vehicleState,
  path,
  selectedSpaceId,
  closestObstacleDist,
  history,
}) {
  const effectivePhase = path && !path.valid ? 'infeasible' : vehicleState.phase
  const statusInfo = STATUS_META[effectivePhase] ?? STATUS_META.ready
  const progressPct = Math.round((vehicleState.progress ?? 0) * 100)
  const isComplete = vehicleState.phase === 'parked'
  const steerDeg = ((vehicleState.steerAngle ?? 0) * 180) / Math.PI

  const distValid = Number.isFinite(closestObstacleDist)
  const clearanceTone = !distValid
    ? 'clear'
    : closestObstacleDist < 1.1
    ? 'danger'
    : closestObstacleDist < 2.4
    ? 'caution'
    : 'clear'

  return (
    <section className="panel stats-panel" aria-label="Simulation telemetry">
      <div className="panel-header">
        <span className="panel-title">TELEMETRY</span>
        <span className={`status-badge tone-${statusInfo.tone}`}>
          {statusInfo.label}
        </span>
      </div>

      <div className="metrics-table">
        <div className="metric-cell">
          <span className="metric-label">OPEN / OCC</span>
          <span className="metric-value mono">
            {stats.available}
            <span className="metric-muted"> / {stats.occupied}</span>
          </span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">GEAR</span>
          <span className={`metric-value mono gear-${vehicleState.gear}`}>
            {vehicleState.gear}
          </span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">VELOCITY</span>
          <span className="metric-value mono">
            {formatSpeedKmh(vehicleState.speed)}
            <small> km/h</small>
          </span>
        </div>
        <div className="metric-cell">
          <span className="metric-label">STEER δ</span>
          <span className="metric-value mono">
            {steerDeg >= 0 ? '+' : ''}
            {steerDeg.toFixed(1)}°
          </span>
        </div>
      </div>

      <div className="progress-section">
        <div className="label-row">
          <span className="field-label">Bay {selectedSpaceId ?? '—'}</span>
          <span className={`field-value mono ${isComplete ? 'accent-emerald' : ''}`}>
            {isComplete ? 'COMPLETE' : `${progressPct}%`}
          </span>
        </div>
        <div className="progress-track">
          <div
            className={`progress-fill ${isComplete ? 'complete' : ''}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div className="kv-rows">
        <div className="kv-row">
          <span>Min Clearance</span>
          <strong className={`mono clearance-val-${clearanceTone}`}>
            {distValid ? `${closestObstacleDist.toFixed(2)} m` : '—'}
          </strong>
        </div>
        <div className="kv-row">
          <span>Planner Set</span>
          <strong className="mono">
            {path?.debug ? `${path.debug.validCount}/${path.debug.totalEvaluated} valid` : '—'}
          </strong>
        </div>
      </div>

      <div className="spark-section">
        <div className="label-row">
          <span className="metric-label">TRACE</span>
          <span className="spark-legend">
            <i className="sw sw-d" /> δ &nbsp;<i className="sw sw-v" /> v
          </span>
        </div>
        <Sparkline history={history} />
      </div>
    </section>
  )
}
