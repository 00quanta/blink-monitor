function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, '0')
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

function EyeBadge({ stats }) {
  if (!stats.running) return <span className="badge badge-sm badge-ghost">已暂停</span>
  if (!stats.faceDetected) return <span className="badge badge-sm badge-error">未检测到人脸</span>
  if (stats.calibrating) return <span className="badge badge-sm badge-info">校准中</span>
  return stats.isEyeClosed ? (
    <span className="badge badge-sm badge-warning">闭眼</span>
  ) : (
    <span className="badge badge-sm badge-success">睁眼</span>
  )
}

/**
 * Pure presentational panel over one frozen stats snapshot, so it renders
 * at most once per session tick (~5 Hz) whatever the detection rate.
 */
export default function StatsPanel({ stats }) {
  return (
    <div className="stats stats-vertical sm:stats-horizontal shadow w-full">
      <div className="stat">
        <div className="stat-title">眨眼总数</div>
        <div className="stat-value text-primary">{stats.count}</div>
        <div className="stat-desc">
          {stats.longClosures > 0 ? `另有 ${stats.longClosures} 次长闭眼` : '自监测开始累计'}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">眨眼频率</div>
        <div className="stat-value">{stats.bpm}</div>
        <div className="stat-desc">次 / 分钟(最近 60 秒)</div>
      </div>
      <div className="stat">
        <div className="stat-title">当前 EAR</div>
        <div className="stat-value text-2xl flex items-center gap-2">
          {stats.currentEAR.toFixed(3)}
          <EyeBadge stats={stats} />
        </div>
        <div className="stat-desc">
          {stats.threshold === null ? '等待校准' : `闭眼阈值 ${stats.threshold.toFixed(3)}`}
        </div>
      </div>
      <div className="stat">
        <div className="stat-title">监测时长</div>
        <div className="stat-value text-secondary">{formatDuration(stats.runningMs)}</div>
        <div className="stat-desc">暂停时不计入</div>
      </div>
    </div>
  )
}
