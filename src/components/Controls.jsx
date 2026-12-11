export default function Controls({ running, onToggle, onReset, onRecalibrate, disabled }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={`btn ${running ? 'btn-warning' : 'btn-primary'}`}
        onClick={onToggle}
        disabled={disabled}
      >
        {running ? '暂停(关闭摄像头)' : '开始监测'}
      </button>
      <button type="button" className="btn btn-ghost" onClick={onReset} disabled={disabled}>
        重置计数
      </button>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={onRecalibrate}
        disabled={disabled || !running}
        title="换了坐姿、距离或光线后可重新校准睁眼基线"
      >
        重新校准
      </button>
    </div>
  )
}
