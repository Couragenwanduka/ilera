import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, Logo } from '@ilera/ui'
import { ApiError } from '@/lib/api'
import { API_MODE } from '@/lib/config'
import { authApi } from '../api'

const field = 'h-[52px] w-full rounded-2xl border-[1.5px] border-line bg-white px-4 text-base outline-none focus:border-indigo'

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col gap-6 bg-paper px-5 pt-8 pb-6">
    <Logo tile="#1A2370" dots="#FFFFFF" className="text-indigo-deep" />
    <h1 className="m-0 font-display text-[28px] leading-tight font-bold tracking-tight">{title}</h1>
    {children}
    <Link to="/sign-in" className="text-center font-semibold text-indigo">Back to sign in</Link>
  </div>
)

const Alert = ({ text }: { text: string }) => (
  <p role="alert" className="m-0 flex gap-2 rounded-2xl bg-alarm-soft px-4 py-3 text-sm text-alarm"><span aria-hidden="true" className="font-bold">!</span>{text}</p>
)

/** Asks for a reset link. The answer is the same whether or not the email has an account. */
export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (API_MODE !== 'live') return <Shell title="Forgot your password?"><p className="m-0 text-muted">This works with the live hospital system only.</p></Shell>

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await authApi.askReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Shell title="Forgot your password?">
      {sent ? (
        <p className="m-0 rounded-2xl bg-white px-4 py-3 text-[15px]">
          If <strong>{email.trim()}</strong> has an Ìlera account, we have sent it a link. It works for 30 minutes. Check your spam folder too.
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <p className="m-0 text-muted">Type the email you signed up with. We will send a link to choose a new password.</p>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Email
            <input className={field} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          {error && <Alert text={error} />}
          <Button type="submit" busy={busy} disabled={!email.includes('@')}>Send the link</Button>
        </form>
      )}
    </Shell>
  )
}

/** Opened from the email link: the token is after "#", so it never reaches a server log. */
export const ResetPasswordPage = () => {
  const navigate = useNavigate()
  const [token] = useState(() => window.location.hash.replace(/^#/, ''))
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const mismatch = again.length > 0 && again !== password
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      await authApi.reset(token, password)
      window.history.replaceState(null, '', window.location.pathname)
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!token) return <Shell title="Choose a new password"><Alert text="This link is not complete. Open it again from the email, or ask for a new one." /><Link to="/forgot-password" className="font-semibold text-indigo">Ask for a new link</Link></Shell>
  if (done) {
    return (
      <Shell title="Password changed">
        <p className="m-0 text-[15px]">Your new password works now. Sign in with it.</p>
        <Button type="button" onClick={() => navigate('/sign-in', { replace: true })}>Sign in</Button>
      </Shell>
    )
  }
  return (
    <Shell title="Choose a new password">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          New password
          <input className={field} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
          <span className="font-normal text-muted">At least 10 characters.</span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Type it again
          <input className={field} type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required aria-invalid={mismatch} />
          {mismatch && <span className="font-normal text-alarm">! The two passwords are not the same.</span>}
        </label>
        {error && <Alert text={error} />}
        {error?.includes('expired') && <Link to="/forgot-password" className="font-semibold text-indigo">Ask for a new link</Link>}
        <Button type="submit" busy={busy} disabled={password.length < 10 || password !== again}>Save the new password</Button>
      </form>
    </Shell>
  )
}
