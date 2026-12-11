import { lazy, Suspense, useCallback, useEffect, useRef } from 'react'
import { ToastContainer, toast } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

import WebcamView from './components/WebcamView.jsx'
import StatsPanel from './components/StatsPanel.jsx'
import ThemeSwitcher from './components/ThemeSwitcher.jsx'
import Controls from './components/Controls.jsx'
import { useFaceEngine } from './hooks/useFaceEngine.js'
import { useCamera } from './hooks/useCamera.js'
import { useBlinkSession, useBlinkStats, useHistoryVersion } from './hooks/useBlinkSession.js'

// Chart.js is the largest remaining dependency; load it off the critical path.
const BlinkChart = lazy(() => import('./components/BlinkChart.jsx'))

// Typical screen-work blink rate is 15–20 / min. Nudge below 12 / min, at most
// once a minute, and only after a minute of running time with a face in view.
const HEALTHY_BPM = 12
const REMINDER_INTERVAL_MS = 60 * 1000
const WARMUP_MS = 60 * 1000

function overlayMessage(engine, camera) {
  if (engine.status === 'error') {
    return (
      <div className="flex flex-col items-center gap-3">
        <span>人脸模型加载失败:{engine.error?.message ?? '未知错误'}</span>
        <button type="button" className="btn btn-sm" onClick={engine.retry}>
          重试
        </button>
      </div>
    )
  }
  if (camera.status === 'off') return '监测已暂停,摄像头已关闭'
  if (camera.status === 'denied') return '摄像头权限被拒绝。请在浏览器地址栏中允许摄像头后刷新页面。'
  if (camera.status === 'error') return `无法打开摄像头:${camera.error?.message ?? '未知错误'}`
  if (camera.status === 'starting') return '正在打开摄像头…'
  if (engine.status === 'loading') return '正在加载人脸模型…'
  return null
}

export default function App() {
  const session = useBlinkSession()
  const stats = useBlinkStats(session)
  const historyVersion = useHistoryVersion(session)
  const engine = useFaceEngine()
  const camera = useCamera(stats.running)

  // Start immediately: the camera and the model load in parallel.
  useEffect(() => {
    session.start()
  }, [session])

  const handleToggle = useCallback(() => {
    if (session.isRunning()) session.pause()
    else session.start()
  }, [session])

  const lastReminderRef = useRef(0)
  useEffect(() => {
    if (!stats.running || !stats.faceDetected || stats.calibrating) return
    if (stats.runningMs < WARMUP_MS || stats.bpm >= HEALTHY_BPM) return
    const now = Date.now()
    if (now - lastReminderRef.current < REMINDER_INTERVAL_MS) return
    lastReminderRef.current = now
    toast.warn(`眨眼频率偏低(${stats.bpm} 次/分钟),记得多眨眼、看看远处 👀`)
  }, [stats])

  const detecting = stats.running && camera.status === 'live' && engine.status === 'ready'

  return (
    <div className="min-h-full bg-base-100 text-base-content">
      <header className="navbar bg-base-200 shadow px-4">
        <div className="flex-1 text-xl font-semibold">blink-monitor</div>
        <ThemeSwitcher />
      </header>

      <main className="max-w-5xl mx-auto p-4 flex flex-col gap-6">
        <section className="flex flex-col lg:flex-row gap-6 items-start">
          <WebcamView
            videoRef={camera.videoRef}
            engine={engine.engine}
            session={session}
            active={detecting}
            overlay={overlayMessage(engine, camera)}
          />
          <div className="flex flex-col gap-4 flex-1 w-full">
            <Controls
              running={stats.running}
              onToggle={handleToggle}
              onReset={session.reset}
              onRecalibrate={session.recalibrate}
              disabled={engine.status !== 'ready'}
            />
            <StatsPanel stats={stats} />
          </div>
        </section>

        <section>
          <Suspense fallback={<div className="skeleton h-64 w-full" />}>
            <BlinkChart session={session} historyVersion={historyVersion} threshold={stats.threshold} />
          </Suspense>
        </section>

        <footer className="text-sm opacity-70 text-center py-4">
          人脸检测完全在浏览器本地运行,摄像头画面不会离开你的设备。
          监测页面需保持可见(可单独开一个小窗口),浏览器会暂停后台标签页的定时器。
        </footer>
      </main>

      <ToastContainer position="bottom-right" theme="colored" />
    </div>
  )
}
