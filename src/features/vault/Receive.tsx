import { useEffect, useState } from 'react'
import { useSubmit } from '@/components/common'
import { Button } from '@/components/ui/button'
export function Receive({ email }: { email: string }) {
  const [enabled, set] = useState<boolean | null>(null)
  const [failed, fail] = useState(false)
  const [attempt, retry] = useState(0)
  const { run, busy, errorNode } = useSubmit()
  useEffect(() => {
    let live = true
    void import('./directory')
      .then((d) => d.accepts(email))
      .then((v) => {
        if (live) set(v)
      })
      .catch(() => {
        if (live) fail(true)
      })
    return () => {
      live = false
    }
  }, [email, attempt])
  return (
    <div className="v-receive">
      <div className="v-grow">
        <strong>Receive files by email</strong>
        <p>
          {failed
            ? 'Could not check invitations. Check your connection and Firestore rules.'
            : enabled === null
              ? 'Checking whether you can receive invitations…'
              : enabled
                ? 'Verified Dayvia users who know your email can invite you. Turning this off keeps existing permissions.'
                : 'Opt in so verified Dayvia users can check your exact email and share Drive files with you.'}
        </p>
        {errorNode}
      </div>
      {failed ? (
        <Button
          variant="outline"
          onClick={() => {
            fail(false)
            retry((n) => n + 1)
          }}
        >
          Retry invitations
        </Button>
      ) : (
        <Button
          variant="outline"
          disabled={busy || enabled === null}
          onClick={() =>
            void run(async () => {
              await (await import('./directory')).optIn(email, !enabled)
              set(!enabled)
            })
          }
        >
          {enabled ? 'Stop invitations' : 'Allow invitations'}
        </Button>
      )}
    </div>
  )
}
