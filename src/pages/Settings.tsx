import { useState } from 'react'
import { blobOperation } from '@/features/Files'
import { id } from '@/domain/model'
import { Moon, Sun } from 'lucide-react'
import { useSession } from '@/services/session'
import { Button } from '@/components/ui/button'
import { Heading, useSubmit } from '@/components/common'
import type { Workspace } from '@/hooks/useWorkspace'
const minuteFields = [
  ['cap', 'Daily maximum (minutes)', 1, 1440],
  ['session', 'Focus session (minutes)', 5, 240],
  ['pause', 'Break (minutes)', 0, 120],
] as const
export function Settings({ workspace }: { workspace: Workspace }) {
  const { prefs, repo, identity, mode, report, sampleBlobs } = useSession(),
    [p, set] = useState({ ...prefs }),
    { busy, run, errorNode } = useSubmit()
  const [minutes, setMinutes] = useState({
    cap: String(prefs.cap),
    session: String(prefs.session),
    pause: String(prefs.pause),
  })
  const [photo, choosePhoto] = useState<File | null>(null)
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return (
    <>
      <Heading title="Settings" subtitle="Set the boundaries Dayvia uses to plan your day." />
      <div className="planner-layout">
        <section className="panel">
          <h2>Planning preferences</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                if (p.end <= p.start) throw Error('Working hours must end after they start.')
                const values = {
                  cap: Number(minutes.cap),
                  session: Number(minutes.session),
                  pause: Number(minutes.pause),
                }
                for (const [key, label, min, max] of minuteFields) {
                  if (
                    !/^\d+$/.test(minutes[key]) ||
                    !Number.isInteger(values[key]) ||
                    values[key] < min ||
                    values[key] > max
                  )
                    throw Error(label + ' must be a whole number from ' + min + ' to ' + max + '.')
                }
                let next = { ...p, ...values }
                if (photo) {
                  if (
                    !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) ||
                    photo.size > 5242880 ||
                    !photo.size
                  )
                    throw Error('Choose a JPG, PNG or WebP up to 5 MB.')
                  const key = id()
                  await blobOperation(identity?.uid, 'put', key, photo, sampleBlobs)
                  next = { ...next, avatar: key }
                }
                try {
                  await repo.put('preferences', next)
                } catch (e) {
                  if (photo && next.avatar)
                    await blobOperation(
                      identity?.uid,
                      'delete',
                      next.avatar,
                      undefined,
                      sampleBlobs,
                    )
                  throw e
                }
                choosePhoto(null)
                set(next)
                report('Preferences saved')
                if (prefs.avatar && next.avatar !== prefs.avatar)
                  await blobOperation(identity?.uid, 'delete', prefs.avatar, undefined, sampleBlobs)
              })
            }}
          >
            <label>
              Display name
              <input
                maxLength={80}
                value={p.name}
                onChange={(e) => set({ ...p, name: e.target.value })}
              />
            </label>
            <label>
              Profile picture
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => choosePhoto(e.target.files?.[0] || null)}
              />
            </label>
            <div className="form-grid">
              <label>
                Start of workday
                <input
                  type="time"
                  required
                  value={p.start}
                  onChange={(e) => set({ ...p, start: e.target.value })}
                />
              </label>
              <label>
                End of workday
                <input
                  type="time"
                  required
                  value={p.end}
                  onChange={(e) => set({ ...p, end: e.target.value })}
                />
              </label>
            </div>
            <fieldset>
              <legend>Working days</legend>
              <div className="days">
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={p.days.includes(d)}
                    onClick={() =>
                      set({
                        ...p,
                        days: p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d],
                      })
                    }
                  >
                    {days[d]}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="form-grid">
              {minuteFields.map(([k, title, min, max]) => (
                <label key={k}>
                  {title}
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    pattern="[0-9]+"
                    title={'Whole minutes from ' + min + ' to ' + max}
                    value={minutes[k]}
                    onChange={(e) =>
                      setMinutes({ ...minutes, [k]: e.target.value.replace(/^0+(?=\d)/, '') })
                    }
                  />
                </label>
              ))}
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={p.alerts}
                onChange={(e) => set({ ...p, alerts: e.target.checked })}
              />
              Show in-app reminders
            </label>
            <Button disabled={busy}>Save preferences</Button>
            {errorNode}
          </form>
        </section>
        <div className="stack">
          <section className="panel">
            <h2>Appearance</h2>
            <div className="choices pad">
              {(['light', 'dark'] as const).map((v) => (
                <Button
                  variant="outline"
                  aria-pressed={workspace.theme === v}
                  key={v}
                  onClick={() => workspace.changeTheme(v)}
                >
                  {v === 'light' ? <Sun size={15} /> : <Moon size={15} />}{' '}
                  {v === 'light' ? 'Light' : 'Dark'}
                </Button>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2>Account & storage</h2>
            <p className="sub">
              {mode === 'Device'
                ? 'Device workspace. Records stay in this browser profile.'
                : mode === 'Sample'
                  ? 'Practice workspace. Changes last until you leave or reload.'
                  : mode + ' workspace · ' + identity?.email}
            </p>
            {identity && (
              <div className="actions pad">
                {!identity.verified && (
                  <button
                    className="text-action"
                    onClick={() =>
                      void run(async () => {
                        const [{ auth }, a] = await Promise.all([
                          import('@/services/firebase'),
                          import('firebase/auth'),
                        ])
                        if (auth.currentUser) await a.sendEmailVerification(auth.currentUser)
                        report('Verification email requested')
                      })
                    }
                  >
                    Send verification email
                  </button>
                )}
                <Button
                  variant="outline"
                  onClick={() =>
                    void run(async () => {
                      const [{ auth }, a] = await Promise.all([
                        import('@/services/firebase'),
                        import('firebase/auth'),
                      ])
                      await a.signOut(auth)
                    })
                  }
                >
                  Sign out
                </Button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
