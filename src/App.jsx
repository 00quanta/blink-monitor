import { useCallback, useEffect, useRef, useState } from 'react'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import WebcamView from './components/WebcamView.jsx'
import StatsPanel from './components/StatsPanel.jsx'
import BlinkChart from './components/BlinkChart.jsx'
import ThemeSwitcher from './components/ThemeSwitcher.jsx'
import Controls from './components/Controls.jsx'
import { useFaceApiModels } from './hooks/useFaceApiModels.js'
import { useBlinkDetector } from './hooks/useBlinkDetector.js'

// A healthy blink rate for screen users is ~15-20/minute. If the user drops
// under this threshold for a sustained period, we nudge them to blink.
const HEALTHY_BPM = 12
const LOW_BPM_REMINDER_MS = 60 * 1000

export default function App() {
  const { status: modelStatus, error: modelError } = useFaceApiModels()
  const modelsReady = modelStatus === 'ready'

  // Default to running; WebcamView will stay idle until models are ready, and
  // Controls are disabled until then.
  const [running, setRunning] = useState(true)

  // A ticking wall clock used by all children that display elapsed time.
  // Updated from inside an interval callback (not synchronously in render).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const {
    record,
    reset,
    blinkCount,
    currentEAR,
    isEyeClosed,
    history,
    bpm,
    startedAt,
  } = useBlinkDetector()

  const handleToggle = useCallback(() => setRunning((r) => !r), [])
  const handleReset = useCallback(() => {
    reset()
  }, [reset])

  // Low blink-rate reminder: if bpm stays below threshold while running, fire
  // a toast at most once per LOW_BPM_REMINDER_MS.
  const lastReminderRef = useRef(0)
  useEffect(() => {
    if (!running) return
    // Only nudge once we have a full minute of data to judge from.
    if (!startedAt || now - startedAt < 60 * 1000) return
    if (bpm >= HEALTHY_BPM) return
    if (now - lastReminderRef.current < LOW_BPM_REMINDER_MS) return
    lastReminderRef.current = now
    toast.warn(`眨眼频率偏低(${bpm}/min),记得多眨眼哦 👀`)
  }, [bpm, running, startedAt, now])

  return (
    <div className="min-h-full bg-base-100 text-base-content">
      <header className="navbar bg-base-200 shadow">
        <div className="flex-1 px-4 text-xl font-semibold">blink-monitor</div>
        <div className="flex-none px-4">
          <ThemeSwitcher />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 flex flex-col gap-6">
        {modelStatus === 'error' && (
          <div role="alert" className="alert alert-error">
            <span>
              无法加载 face-api.js 模型。请确认 <code>public/models/</code>{' '}
              目录下已放置模型文件(参见 README)。
              {modelError?.message ? ` 详细:${modelError.message}` : ''}
            </span>
          </div>
        )}

        <section className="flex flex-col lg:flex-row gap-6 items-start">
          <WebcamView
            running={running}
            modelsReady={modelsReady}
            onSample={record}
          />
          <div className="flex flex-col gap-4 flex-1 w-full">
            <Controls
              running={running}
              onToggle={handleToggle}
              onReset={handleReset}
              disabled={!modelsReady}
            />
            <StatsPanel
              blinkCount={blinkCount}
              bpm={bpm}
              currentEAR={currentEAR}
              isEyeClosed={isEyeClosed}
              startedAt={startedAt}
              now={now}
            />
          </div>
        </section>

        <section>
          <BlinkChart history={history} now={now} />
        </section>

        <footer className="text-sm opacity-70 text-center py-4">
          所有人脸识别推理均在浏览器本地完成,不会上传任何图像数据。
        </footer>
      </main>

      <ToastContainer position="bottom-right" theme="colored" />
    </div>
  )
}
