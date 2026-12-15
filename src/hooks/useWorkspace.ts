import { useEffect, useState } from 'react'
import { dateKey } from '@/lib/calendar'

type Theme = 'light' | 'dark'
type Entries = Record<string, string>
const focusPrefix = 'dayvia.focus.v1.'
const themeKey = 'dayvia.theme.v1'
function readEntries(): Entries {
  const entries: Entries = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(focusPrefix)) continue
      const date = key.slice(focusPrefix.length)
      const value = localStorage.getItem(key)
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && value?.trim()) entries[date] = value
    }
  } catch {
    /* Private browsing may restrict storage. */
  }
  return entries
}
function readTheme(): Theme {
  try {
    return localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}
export function useWorkspace(sample = false) {
  const [entries, setEntries] = useState<Entries>(() => (sample ? {} : readEntries()))
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (sample) return
    const sync = () => {
      setEntries(readEntries())
      setTheme(readTheme())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [sample])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  function changeTheme(next: Theme) {
    setTheme(next)
    if (sample) return
    try {
      localStorage.setItem(themeKey, next)
      setMessage('')
    } catch {
      setMessage('Appearance changed for this visit. Browser storage is unavailable.')
    }
  }
  function saveFocus(day: Date, value: string) {
    const key = dateKey(day)
    const trimmed = value.trim()
    if (!sample) {
      if (trimmed) localStorage.setItem(focusPrefix + key, trimmed)
      else localStorage.removeItem(focusPrefix + key)
    }
    setEntries((previous) => {
      const next = { ...previous }
      if (trimmed) next[key] = trimmed
      else delete next[key]
      return next
    })
  }
  return { entries, theme, message, changeTheme, saveFocus }
}
export type Workspace = ReturnType<typeof useWorkspace>
