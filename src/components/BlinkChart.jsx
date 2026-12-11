import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'

ChartJS.register(LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const WINDOW_MS = 60 * 1000

// Static options: numeric x axis (seconds ago) with pre-parsed {x, y}
// points, no animation and no bezier smoothing — the cheap path for a
// streaming line chart in Chart.js.
const OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  parsing: false,
  normalized: true,
  plugins: {
    legend: { position: 'top' },
    title: { display: true, text: '最近 60 秒 EAR 变化' },
    tooltip: { enabled: false },
  },
  scales: {
    x: {
      type: 'linear',
      min: -60,
      max: 0,
      ticks: { stepSize: 10, callback: (v) => `${-v}s` },
    },
    y: { min: 0, max: 0.5 },
  },
}

/**
 * EAR over the last 60 s plus the current (adaptive) closed-eye threshold.
 * Rebuilt only when the session reports new samples (`historyVersion`) or
 * the threshold changes, so idle and paused periods cost nothing.
 */
export default function BlinkChart({ session, historyVersion, threshold }) {
  const data = useMemo(() => {
    const { times, ears, count } = session.readHistoryWindow(WINDOW_MS)
    const latest = count > 0 ? times[count - 1] : 0
    const points = new Array(count)
    for (let i = 0; i < count; i++) {
      points[i] = { x: (times[i] - latest) / 1000, y: ears[i] }
    }
    const datasets = [
      {
        label: 'EAR',
        data: points,
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        borderWidth: 1.5,
        fill: true,
        pointRadius: 0,
      },
    ]
    if (threshold !== null) {
      datasets.push({
        label: '闭眼阈值',
        data: [
          { x: -60, y: threshold },
          { x: 0, y: threshold },
        ],
        borderColor: 'rgb(239, 68, 68)',
        borderDash: [6, 6],
        borderWidth: 1.5,
        pointRadius: 0,
      })
    }
    return { datasets }
    // historyVersion is the change signal for the session's internal buffer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, historyVersion, threshold])

  return (
    <div className="h-64 w-full bg-base-200 rounded-box p-4">
      <Line data={data} options={OPTIONS} />
    </div>
  )
}
