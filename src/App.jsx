import { useCallback, useEffect, useRef } from 'react'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import WebcamView from './components/WebcamView.jsx'
import StatsPanel from './components/StatsPanel.jsx'
import BlinkChart from './components/BlinkChart.jsx'
import ThemeSwitcher from './components/ThemeSwitcher.jsx'
import Controls from './components/Controls.jsx'
import { useFaceApiModels } from './hooks/useFaceApiModels.js'
import {
  useBlinkSession,
  useBlinkStats,
  useHistoryVersion,
} from './hooks/useBlinkSession.js'

// Healthy screen-user blink rate is 15–20 / min. We nudge below 12 / min,
// at most once per minute, and only after at least a minute of actual
// running time so the rolling window has real data to judge.
const HEALTHY_BPM = 12
const LOW_BPM_REMINDER_MS = 60 * 1000
const WARMUP_MS = 60 * 1000

export default function App() {
  const { status: modelStatus, error: modelError } = useFaceApiModels()
  const modelsReady = modelStatus === 'ready'

  const session = useBlinkSession()
  const stats = useBlinkStats(session)
  const historyVersion = useHistoryVersion(session)

  // Auto-start as soon as models are ready. `session.start()` is an
  // external effect (not React state), so this is a legitimate effect
  // body rather than a setState-in-effect.
  useEffect(() => {
    if (modelsReady) session.start()
  }, [modelsReady, session])

  const handleToggle = useCallback(() => {
    if (session.isRunning()) session.pause()
    else session.start()
  }, [session])

  const handleReset = useCallback(() => {
    session.reset()
  }, [session])

  // Low blink-rate reminder: fires through a plain toast pipeline, rate
  // limited by a ref so the effect body never has to gate on wall time.
  const lastReminderRef = useRef(0)
  useEffect(() => {
    if (!stats.running) return
    if (stats.runningMs < WARMUP_MS) return
    if (stats.bpm >= HEALTHY_BPM) return
    const now = Date.now()
    if (now - lastReminderRef.current < LOW_BPM_REMINDER_MS) return
    lastReminderRef.current = now
    toast.warn(`眨眼频率偏低(${stats.bpm}/min),记得多眨眼哦 👀`)
  }, [stats.running, stats.runningMs, stats.bpm])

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
            session={session}
            running={stats.running}
            modelsReady={modelsReady}
          />
          <div className="flex flex-col gap-4 flex-1 w-full">
            <Controls
              running={stats.running}
              onToggle={handleToggle}
              onReset={handleReset}
              disabled={!modelsReady}
            />
            <StatsPanel stats={stats} />
          </div>
        </section>

        <section>
          <BlinkChart session={session} historyVersion={historyVersion} />
        </section>

        <footer className="text-sm opacity-70 text-center py-4">
          所有人脸识别推理均在浏览器本地完成,不会上传任何图像数据。
        </footer>
      </main>

      <ToastContainer position="bottom-right" theme="colored" />
    </div>
  )
}
