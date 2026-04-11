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

/**
 * Renders a sliding 60s window of the EAR signal along with a threshold line.
 * Points where EAR dips below the threshold — i.e. blinks — are clearly
 * visible as troughs.
 *
 * `now` is injected from the parent so this component stays pure (no calls
 * to Date.now() during render).
 */
export default function BlinkChart({ history, now, earThreshold = 0.22 }) {
  const data = useMemo(() => {
    const windowMs = 60 * 1000
    const recent = history.filter((h) => now - h.t <= windowMs)
    const labels = recent.map(
      (h) => `${Math.max(0, Math.round((now - h.t) / 1000))}s`
    )
    return {
      labels,
      datasets: [
        {
          label: 'EAR',
          data: recent.map((h) => h.ear),
          borderColor: 'rgb(59, 130, 246)',
          backgroundColor: 'rgba(59, 130, 246, 0.15)',
          fill: true,
          tension: 0.3,
          pointRadius: 0,
        },
        {
          label: '阈值',
          data: recent.map(() => earThreshold),
          borderColor: 'rgb(239, 68, 68)',
          borderDash: [6, 6],
          pointRadius: 0,
          fill: false,
        },
      ],
    }
  }, [history, now, earThreshold])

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
