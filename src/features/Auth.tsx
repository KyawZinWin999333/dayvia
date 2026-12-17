import { useState } from 'react'
import { Sunrise } from 'lucide-react'
import { Button } from '@/components/ui/button'
export function Auth() {
  const [page, setPage] = useState<'login' | 'register' | 'reset'>('login'),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const title =
    page === 'login'
      ? 'Welcome back'
      : page === 'register'
        ? 'Create an account'
        : 'Reset your password'
  async function submit() {
    setBusy(true)
    setMessage('')
    try {
      const [{ auth }, a] = await Promise.all([
        import('@/services/firebase'),
        import('firebase/auth'),
      ])
      if (page === 'register') {
        const { user } = await a.createUserWithEmailAndPassword(auth, email.trim(), password)
        await a.sendEmailVerification(user)
      } else if (page === 'reset') {
        await a.sendPasswordResetEmail(auth, email.trim())
        setMessage('Check your inbox for reset instructions if this email has an account.')
      } else await a.signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Sign-in failed. Try again.')
    } finally {
      setBusy(false)
    }
  }
  async function google() {
    setBusy(true)
    setMessage('')
    try {
      const [{ auth }, a] = await Promise.all([
        import('@/services/firebase'),
        import('firebase/auth'),
      ])
      await a.signInWithPopup(auth, new a.GoogleAuthProvider())
    } catch (e) {
      const code = (e as { code?: string }).code
      setMessage(
        code === 'auth/popup-closed-by-user'
          ? 'Google sign-in cancelled.'
          : 'Google sign-in is unavailable. Check your connection or use email and password.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="auth-page">
      <section className="panel">
        <div className="brand">
          <span className="brand-icon">
            <Sunrise />
          </span>
          Dayvia
        </div>
        <h1>{title}</h1>
        <p>Your Day, Your Direction.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <label>
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {page !== 'reset' && (
            <label>
              Password
              <input
                type="password"
                required
                minLength={page === 'register' ? 6 : 1}
                autoComplete={page === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <Button disabled={busy}>
            {busy
              ? 'Please wait…'
              : page === 'reset'
                ? 'Send reset email'
                : page === 'register'
                  ? 'Create account'
                  : 'Sign in'}
          </Button>
        </form>
        {page !== 'reset' && import.meta.env.VITE_GOOGLE_SIGN_IN === 'true' && (
          <Button variant="outline" disabled={busy} onClick={() => void google()}>
            Continue with Google
          </Button>
        )}
        <div className="actions">
          {(['login', 'register', 'reset'] as const)
            .filter((s) => s !== page)
            .map((s) => (
              <button
                key={s}
                className="text-action"
                onClick={() => {
                  setPage(s)
                  setMessage('')
                  setPassword('')
                }}
              >
                {s === 'login'
                  ? 'Sign in'
                  : s === 'register'
                    ? 'Create account'
                    : 'Forgot password?'}
              </button>
            ))}
        </div>
        {message && <p role="status">{message}</p>}
        <nav className="actions" aria-label="Dayvia information">
          <a className="text-action" href="/about.html">About Dayvia</a>
          <a className="text-action" href="/privacy.html">Privacy policy</a>
          <a className="text-action" href="/terms.html">Terms of service</a>
        </nav>
      </section>
    </main>
  )
}
