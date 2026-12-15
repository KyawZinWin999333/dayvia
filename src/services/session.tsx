import { OfflineFiles } from '@/features/vault/OfflineFiles'
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useTeams } from '@/hooks/useTeams'
import { localRepository, type Repository } from './repository'
import { emptyData, defaults, type Data } from '@/domain/model'
import { createSampleWorkspace } from './sample'
const cloud =
  import.meta.env.MODE !== 'device' &&
  (import.meta.env.MODE === 'emulator' ||
    import.meta.env.VITE_USE_EMULATORS === 'true' ||
    import.meta.env.VITE_DATA_MODE === 'firebase' ||
    (!import.meta.env.VITE_DATA_MODE && Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID)))
type Identity = { uid: string; email: string; verified: boolean }
type Session = ReturnType<typeof useTeams> & {
  repo: Repository
  identity: Identity | null
  mode: 'Device' | 'Firebase' | 'Emulator' | 'Sample'
  sampleBlobs?: Map<string, Blob>
  switchSample: () => void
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
  const [offline, setOffline] = useState('')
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
            setOffline('')
            if (account && !navigator.onLine) {
              setOffline(account.uid)
              return
            }
            setAdapter(null)
            setUser(null)
            setError('')
            ready(false)
            if (account) {
              try {
                // Verification may have happened in another tab since the last sign-in.
                if (!account.emailVerified) await account.reload()
                if (
                  account.emailVerified &&
                  !(await account.getIdTokenResult()).claims.email_verified
                )
                  await account.getIdToken(true)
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
  if (offline) return <OfflineFiles key={offline} uid={offline} />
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
    <WorkspaceSelector key={user?.uid || 'local'} repo={adapter} identity={user}>
      {children}
    </WorkspaceSelector>
  )
}
type WorkspaceProps = { repo: Repository; identity: Identity | null; children: ReactNode }
function WorkspaceSelector({ repo, identity, children }: WorkspaceProps) {
  const [sample, setSample] = useState<ReturnType<typeof createSampleWorkspace> | null>(null)
  const switchSample = useCallback(
    () => setSample((current) => (current ? null : createSampleWorkspace())),
    [],
  )
  return (
    <DataProvider
      key={sample ? 'sample' : 'personal'}
      repo={sample?.repo ?? repo}
      identity={sample ? null : identity}
      sampleBlobs={sample?.blobs}
      switchSample={switchSample}
    >
      {children}
    </DataProvider>
  )
}
function DataProvider({
  repo,
  identity,
  children,
  sampleBlobs,
  switchSample,
}: WorkspaceProps & Pick<Session, 'sampleBlobs' | 'switchSample'>) {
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
  const { teams, invites, teamError } = useTeams(identity)
  const value = useMemo<Session>(
    () => ({
      repo,
      teams,
      invites,
      teamError,
      identity,
      data: data || emptyData(),
      now,
      report,
      sampleBlobs,
      switchSample,
      mode: sampleBlobs
        ? 'Sample'
        : !cloud
          ? 'Device'
          : import.meta.env.MODE === 'emulator' || import.meta.env.VITE_USE_EMULATORS === 'true'
            ? 'Emulator'
            : 'Firebase',
    }),
    [repo, identity, data, now, sampleBlobs, switchSample, teams, invites, teamError],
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
