import { useEffect, useState } from 'react'

const THEMES = [
  ['', '跟随系统'],
  ['light', 'light'],
  ['dark', 'dark'],
  ['cupcake', 'cupcake'],
  ['cyberpunk', 'cyberpunk'],
]
const STORAGE_KEY = 'blink-monitor.theme'

// Storage can be unavailable (private mode, blocked site data); the theme
// is a convenience, so failures are ignored.
function readTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeTheme(theme) {
  try {
    if (theme) localStorage.setItem(STORAGE_KEY, theme)
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

export default function ThemeSwitcher() {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    // No data-theme lets daisyUI follow the OS light/dark preference.
    if (theme) document.documentElement.setAttribute('data-theme', theme)
    else document.documentElement.removeAttribute('data-theme')
    writeTheme(theme)
  }, [theme])

  return (
    <select
      className="select select-bordered select-sm w-32"
      value={theme}
      onChange={(e) => setTheme(e.target.value)}
      aria-label="主题"
    >
      {THEMES.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  )
}
