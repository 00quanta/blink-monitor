import { useMemo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const WINDOW_MS = 60 * 1000

/**
 * Renders a sliding 60 s window of the EAR signal along with a threshold
 * line. Pulls history directly from the session via its typed-array ring
 * buffer and rebuilds the chart dataset only when `historyVersion` changes,
 * so pausing or idle periods cost nothing.
 */
export default function BlinkChart({ session, historyVersion }) {
  const data = useMemo(() => {
    const earThreshold = session.earThreshold
    const { times, ears, count } = session.readHistoryWindow(WINDOW_MS)
    const anchor = count > 0 ? times[count - 1] : 0

    const labels = new Array(count)
    const earSeries = new Array(count)
    const threshSeries = new Array(count)
    for (let i = 0; i < count; i++) {
      labels[i] = `${Math.max(0, Math.round((anchor - times[i]) / 1000))}s`
      earSeries[i] = ears[i]
      threshSeries[i] = earThreshold
    }

    return {
      labels,
      datasets: [
        {
          label: 'EAR',
          data: earSeries,
          borderColor: 'rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
        {
          label: '阈值',
          data: threshSeries,
          borderColor: 'rgb(239, 68, 68)',
          borderDash: [6, 6],
          pointRadius: 0,
          fill: false,
        },
      ],
    }
    // historyVersion is the only signal we need: when it bumps there is
    // new data to show, otherwise the last dataset is still accurate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, historyVersion])

  const options = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { position: 'top' },
        title: { display: true, text: '最近 60 秒 EAR 变化' },
      },
      scales: {
        x: { reverse: true, ticks: { maxTicksLimit: 6 } },
        y: { min: 0, max: 0.5 },
      },
    }),
    []
  )

  return (
    <div className="h-64 w-full bg-base-200 rounded-box p-4">
      <Line data={data} options={options} />
    </div>
  )
}
