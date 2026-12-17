import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Modal, useSubmit } from '@/components/common'
import { Button } from '@/components/ui/button'
import { useSession } from '@/services/session'
import { type Drive, prepareGoogle, authorize, configured } from './drive'
const Context = createContext<{ drive: Drive | null; connect: () => void; disconnect: () => void }>(
  { drive: null, connect: () => {}, disconnect: () => {} },
)
export const useDrive = () => useContext(Context)
export function DriveProvider({ children }: { children: ReactNode }) {
  const [drive, set] = useState<Drive | null>(null),
    [open, show] = useState(false)
  useEffect(() => {
    if (!drive) return
    const timer = setTimeout(() => set(null), Math.max(0, drive.expires - Date.now()))
    return () => clearTimeout(timer)
  }, [drive])
  return (
    <Context.Provider value={{ drive, connect: () => show(true), disconnect: () => set(null) }}>
      {children}
      {open && (
        <Connect
          close={() => show(false)}
          done={(d) => {
            set(d)
            show(false)
          }}
        />
      )}
    </Context.Provider>
  )
}
function Connect({ close, done }: { close: () => void; done: (d: Drive) => void }) {
  const { identity } = useSession(),
    { run, busy, errorNode } = useSubmit()
  const [ready, set] = useState('Loading Google…')
  const unverified = identity && !identity.verified
  useEffect(() => {
    if (!configured || unverified) return
    void prepareGoogle()
      .then(() => set(''))
      .catch(() => set('Unable to load Google. Check your connection and reopen this window.'))
  }, [unverified])
  return (
    <Modal title="Connect Google Drive" close={close}>
      <div className="v-stack">
        <p>
          Dayvia checks your Drive email and can preview, update, share and trash files you
          upload or select through Google Picker. Your other files stay outside Vault.
          Offline copies stay in this browser.{' '}
          <a className="text-action" href="/privacy.html" target="_blank" rel="noreferrer">
            Privacy policy
          </a>
        </p>
        {unverified ? (
          <p>Verify your Dayvia email and refresh before connecting Drive.</p>
        ) : !configured ? (
          <>
            <strong>Set up Google Drive in your project</strong>
            <p>
              Enable the Google Drive and Google Picker APIs. Add your OAuth client ID, project
              number and restricted Picker browser key to .env.local, then restart Dayvia. See
              docs/VAULT.md for Windows setup.
            </p>
            <p>You can still save files in this browser.</p>
            <Button onClick={close}>Continue locally</Button>
          </>
        ) : (
          <>
            <p>
              {identity
                ? 'Use ' + identity.email + '.'
                : 'Use a private browser profile. Anyone using this profile can see device files and offline copies.'}{' '}
              The connection lasts until the token expires, you disconnect or the page reloads.
            </p>
            {errorNode}
            <Button
              disabled={busy || !!ready}
              onClick={() => void run(async () => done(await authorize(identity?.email)))}
            >
              {ready || (busy ? 'Connecting…' : 'Continue with Google')}
            </Button>
          </>
        )}
      </div>
    </Modal>
  )
}
