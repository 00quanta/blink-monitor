function formatDuration(ms) {
  if (!ms || ms < 0) return '00:00'
  const totalSeconds = Math.floor(ms / 1000)
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

/**
 * Pure presentational stats panel. The monitoring clock is driven by `now`,
 * which the parent ticks once per second, so the duration updates reactively
 * without this component owning any effects.
 */
export default function StatsPanel({
  blinkCount,
  bpm,
  currentEAR,
  isEyeClosed,
  startedAt,
  now,
}) {
  const elapsed = startedAt ? Math.max(0, now - startedAt) : 0

  return (
    <div className="stats stats-vertical lg:stats-horizontal shadow w-full">
      <div className="stat">
        <div className="stat-title">眨眼总数</div>
        <div className="stat-value text-primary">{blinkCount}</div>
        <div className="stat-desc">自监测开始累计</div>
      </div>
      <div className="stat">
        <div className="stat-title">眨眼频率</div>
        <div className="stat-value">{bpm}</div>
        <div className="stat-desc">次 / 分钟(滚动 60s)</div>
      </div>
      <div className="stat">
        <div className="stat-title">当前 EAR</div>
        <div className="stat-value text-sm">
          {currentEAR.toFixed(3)}
          <span
            className={`badge badge-sm ml-2 ${
              isEyeClosed ? 'badge-warning' : 'badge-success'
            }`}
          >
            {isEyeClosed ? '闭眼' : '睁眼'}
          </span>
        </div>
        <div className="stat-desc">Eye Aspect Ratio</div>
      </div>
      <div className="stat">
        <div className="stat-title">监测时长</div>
        <div className="stat-value text-secondary">{formatDuration(elapsed)}</div>
        <div className="stat-desc">mm:ss</div>
      </div>
    </div>
  )
}
