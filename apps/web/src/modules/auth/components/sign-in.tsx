import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Adire, Button, Logo } from '@ilera/ui'
import { api, ApiError } from '@/lib/api'
import { DEMO_ACCOUNT } from '@/lib/api/demo-data'
import { API_MODE } from '@/lib/config'
import { setSession } from '../hooks/use-session'

const field = 'h-[52px] w-full rounded-2xl border-[1.5px] border-line bg-white px-4 text-base outline-none focus:border-indigo'

// The design signs in with a phone code. The backend only has email and
// password today, so that is what this screen asks for.
const SignInPage = () => {
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const { token, role } = await api.login(email.trim(), password)
      if (role !== 'ROLE_PATIENT') throw new ApiError('This app is for patients. Staff use the staff app.', 403)
      const me = await api.me(token)
      setSession({ token, me })
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col bg-paper">
      <section className="relative overflow-hidden bg-indigo-deep px-6 pt-8 pb-10 text-white">
        <Adire color="#2F3C99" opacity={0.5} />
        <svg aria-hidden="true" width="180" height="180" className="absolute -right-12 -bottom-16"><circle cx="90" cy="90" r="86" fill="#E0782F" /></svg>
        <div className="relative flex flex-col gap-8">
          <Logo />
          <div>
            <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-tight">Sign in to see your visits</h1>
            <p className="mt-2 mb-0 max-w-[260px] text-[15px] text-soft">Book, change or check a visit at Obioma Specialist Hospital.</p>
          </div>
        </div>
      </section>

      <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-6" noValidate>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Email
          <input className={field} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Password
          <input className={field} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>

        {error && (
          <p role="alert" className="m-0 flex gap-2 rounded-2xl bg-alarm-soft px-4 py-3 text-sm text-alarm">
            <span aria-hidden="true" className="font-bold">!</span>{error}
          </p>
        )}

        <Button type="submit" busy={busy} disabled={!email || !password}>Sign in</Button>
        {API_MODE === 'live' && <Link to="/forgot-password" className="text-center text-sm font-semibold text-indigo">Forgot your password?</Link>}
        {API_MODE === 'live' && <Link to="/sign-up" className="text-center font-semibold text-indigo">New here? Make an account</Link>}

        {API_MODE === 'demo' && (
          <div className="mt-auto flex flex-col gap-2 rounded-2xl bg-white p-4 text-sm">
            <span className="font-semibold">Demo mode</span>
            <span className="text-muted">No backend needed. Your bookings stay in this browser.</span>
            <Button type="button" variant="secondary" onClick={() => { setEmail(DEMO_ACCOUNT.email); setPassword(DEMO_ACCOUNT.password) }}>
              Use the demo patient
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}

export default SignInPage
