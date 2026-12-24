import { useEffect, useState } from 'react'

export type ThemeMode = 'dark' | 'light'

const KEY = 'ms_theme'

export function getTheme(): ThemeMode {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(mode: ThemeMode) {
  const isDark = mode === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    // ignore storage errors
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', isDark ? '#000000' : '#FFFFFF')
}

export function useTheme(): [ThemeMode, () => void, (m: ThemeMode) => void] {
  const [mode, setModeState] = useState<ThemeMode>(getTheme)

  useEffect(() => {
    applyTheme(mode)
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setModeState(e.newValue === 'light' ? 'light' : 'dark')
    }
    const onCustom = (e: Event) => {
      const next = (e as CustomEvent<ThemeMode>).detail
      if (next === 'dark' || next === 'light') setModeState(next)
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('ms-theme-change', onCustom)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('ms-theme-change', onCustom)
    }
  }, [mode])

  const setMode = (next: ThemeMode) => {
    applyTheme(next)
    setModeState(next)
    window.dispatchEvent(new CustomEvent('ms-theme-change', { detail: next }))
  }

  const toggle = () => setMode(mode === 'dark' ? 'light' : 'dark')

  return [mode, toggle, setMode]
}
