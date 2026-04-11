export default function Controls({ running, onToggle, onReset, disabled }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={`btn ${running ? 'btn-warning' : 'btn-primary'}`}
        onClick={onToggle}
        disabled={disabled}
      >
        {running ? '暂停监测' : '开始监测'}
      </button>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={onReset}
        disabled={disabled}
      >
        重置
      </button>
    </div>
  )
}
