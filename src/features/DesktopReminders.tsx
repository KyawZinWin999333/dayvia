import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { useSession } from '@/services/session'
import { alerts } from './Notifications'
import { Button } from '@/components/ui/button'

const preferenceEvent = 'dayvia-desktop-change'
function useDesktopPreference() {
  const { identity, mode } = useSession()
  const key = 'dayvia.desktop.' + (identity?.uid ?? 'local')
  const available = mode !== 'Sample' && window.isSecureContext && 'Notification' in window
  function enabled() {
    try {
      return (
        available && Notification.permission === 'granted' && localStorage.getItem(key) === 'on'
      )
    } catch {
      return false
    }
  }
  const [on, setOn] = useState(enabled)
  useEffect(() => {
    function refresh() {
      try {
        setOn(
          available && Notification.permission === 'granted' && localStorage.getItem(key) === 'on',
        )
      } catch {
        setOn(false)
      }
    }
    window.addEventListener(preferenceEvent, refresh)
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener(preferenceEvent, refresh)
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [available, key])
  return { available, on, key }
}
export function DesktopSettings() {
  const { on, key, available } = useDesktopPreference()
  const { report } = useSession()
  if (!available) return null
  async function toggle() {
    try {
      if (!on && (await Notification.requestPermission()) !== 'granted') {
        report('Allow notifications in the browser’s site settings to use desktop reminders.')
        return
      }
      localStorage.setItem(key, on ? 'off' : 'on')
      window.dispatchEvent(new Event(preferenceEvent))
    } catch {
      report('This browser could not save your notification preference.')
    }
  }
  return (
    <section className="panel">
      <h2>Desktop reminders</h2>
      <p className="sub">
        While Dayvia is open, show unread deadlines and events due within 15 minutes on this
        browser. Task titles may appear on your lock screen. In-app reminders must be enabled.
      </p>
      <Button variant="outline" aria-pressed={on} onClick={() => void toggle()}>
        {on ? 'Disable desktop reminders' : 'Enable desktop reminders'}
      </Button>
    </section>
  )
}
export function DesktopReminders() {
  const { on, key } = useDesktopPreference()
  const { data, now, prefs, report } = useSession()
  useEffect(() => {
    if (!on || !prefs.alerts) return
    const upcoming = alerts(data, now).filter(
      (item) =>
        item.time >= now &&
        item.time <= now + 15 * 60000 &&
        !data.receipts.some((r) => r.id === item.id),
    )
    if (!upcoming.length) return
    try {
      const saved = key + '.shown'
      const seen = new Set<string>(JSON.parse(localStorage.getItem(saved) ?? '[]'))
      if (upcoming.every((item) => seen.has(item.id))) return
      for (const item of upcoming) {
        if (seen.has(item.id)) continue
        new Notification('Dayvia · ' + item.reason, {
          body: item.title + ' · ' + format(item.time, 'h:mm a'),
          tag: key + item.id,
        })
        seen.add(item.id)
      }
      localStorage.setItem(saved, JSON.stringify([...seen].slice(-200)))
    } catch {
      report('Desktop reminders are unavailable. Check Notifications in Dayvia.')
      try {
        localStorage.removeItem(key)
        window.dispatchEvent(new Event(preferenceEvent))
      } catch {
        return
      }
    }
  }, [on, key, data, now, prefs.alerts, report])
  return null
}
