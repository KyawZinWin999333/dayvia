import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { localRepository, type Repository } from './repository'
import { emptyData, defaults, type Data } from '@/domain/model'
const cloud =
  import.meta.env.MODE === 'emulator' ||
  import.meta.env.VITE_USE_EMULATORS === 'true' ||
  import.meta.env.VITE_DATA_MODE === 'firebase' ||
  Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID)
type Identity = { uid: string; email: string; verified: boolean }
type Session = {
  repo: Repository
  identity: Identity | null
  mode: 'Device' | 'Firebase' | 'Emulator'
  data: Data
  now: number
  report: (text: string) => void
}
const Context = createContext<Session | null>(null)
export function useSession() {
  const ctx = useContext(Context)
  if (!ctx) throw Error('Workspace unavailable')
  return { ...ctx, prefs: ctx.data.preferences.find((p) => p.id === 'main') || defaults }
}
export function SessionProvider({ children, login }: { children: ReactNode; login: ReactNode }) {
  const [user, setUser] = useState<Identity | null>(null),
    [authReady, ready] = useState(!cloud),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0)
  const [adapter, setAdapter] = useState<Repository | null>(cloud ? null : localRepository)
  useEffect(() => {
    if (!cloud) return
    let active = true,
      stop = () => {},
      generation = 0
    Promise.all([import('./firebase'), import('firebase/auth')])
      .then(([f, a]) => {
        if (!active) return
        stop = a.onAuthStateChanged(
          f.auth,
          async (account) => {
            const turn = ++generation
            setAdapter(null)
            setUser(null)
            setError('')
            ready(false)
            if (account) {
              try {
                await f.ensureProfile(account.uid)
                if (!active || turn !== generation) return
                setUser({
                  uid: account.uid,
                  email: account.email || '',
                  verified: account.emailVerified,
                })
                setAdapter(f.cloudRepository(account.uid))
              } catch (e) {
                if (active && turn === generation) setError(String(e))
              }
            }
            if (active && turn === generation) ready(true)
          },
          (e) => {
            if (active) setError(e.message)
          },
        )
      })
      .catch((e) => {
        if (active) setError(String(e))
      })
    return () => {
      active = false
      stop()
    }
  }, [retry])
  if (error)
    return (
      <div className="gate">
        <h1>Workspace connection</h1>
        <p role="alert">{error}</p>
        <button
          onClick={() => {
            setError('')
            setRetry((n) => n + 1)
          }}
        >
          Retry connection
        </button>
      </div>
    )
  if (!authReady)
    return (
      <div className="gate" role="status">
        Opening your workspace…
      </div>
    )
  if (!adapter) return <>{login}</>
  return (
    <DataProvider key={user?.uid || 'local'} repo={adapter} identity={user}>
      {children}
    </DataProvider>
  )
}
function DataProvider({
  repo,
  identity,
  children,
}: {
  repo: Repository
  identity: Identity | null
  children: ReactNode
}) {
  const [data, setData] = useState<Data | null>(null),
    [issue, setIssue] = useState(''),
    [toast, report] = useState(''),
    [now, setNow] = useState(Date.now),
    [attempt, retry] = useState(0)
  useEffect(
    () =>
      repo.watch(
        (next) => {
          setData(next)
          setIssue('')
        },
        (e) => setIssue(e.message),
      ),
    [repo, attempt],
  )
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => report(''), 6000)
    return () => clearTimeout(t)
  }, [toast])
  const value = useMemo<Session>(
    () => ({
      repo,
      identity,
      data: data || emptyData(),
      now,
      report,
      mode: !cloud
        ? 'Device'
        : import.meta.env.MODE === 'emulator' || import.meta.env.VITE_USE_EMULATORS === 'true'
          ? 'Emulator'
          : 'Firebase',
    }),
    [repo, identity, data, now],
  )
  if (issue)
    return (
      <div className="gate">
        <h1>Workspace unavailable</h1>
        <p role="alert">{issue}</p>
        <button
          onClick={() => {
            setIssue('')
            retry((n) => n + 1)
          }}
        >
          Retry
        </button>
      </div>
    )
  if (!data)
    return (
      <div className="gate" role="status">
        Loading your workspace…
      </div>
    )
  return (
    <Context.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button onClick={() => report('')} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  )
}
