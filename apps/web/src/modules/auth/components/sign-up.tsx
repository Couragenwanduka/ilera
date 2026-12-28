import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Adire, Button, Logo } from '@ilera/ui'
import { api, ApiError } from '@/lib/api'
import { API_MODE } from '@/lib/config'
import { authApi, type SignUp } from '../api'
import { setSession } from '../hooks/use-session'

const field = 'h-[52px] w-full rounded-2xl border-[1.5px] border-line bg-white px-4 text-base outline-none focus:border-indigo'

const EMPTY: SignUp = {
  firstName: '', lastName: '', email: '', password: '', phoneNumber: '', address: '', dateOfBirth: '', gender: 'FEMALE',
  emergencyContactName: '', emergencyContactPhone: '', emergencyContactRelationship: '', reminders: true,
}

// A new patient makes their own account. Checks run when they send it; what they typed stays.
const SignUpPage = () => {
  const navigate = useNavigate()
  const [f, setF] = useState<SignUp>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [seenBefore, setSeenBefore] = useState(false)
  const set = (k: keyof SignUp) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const short = f.password.length > 0 && f.password.length < 10

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const { hospitalNumber, appCode, ...rest } = f
      const { token } = await authApi.signUp(seenBefore ? { ...rest, email: f.email.trim(), hospitalNumber: hospitalNumber?.trim(), appCode: appCode?.trim() } : { ...rest, email: f.email.trim() })
      setSession({ token, me: await api.me(token) })
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const text = (k: keyof SignUp, label: string, type = 'text', auto?: string) => (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">{label}
      <input className={field} type={type} autoComplete={auto} value={f[k] as string} onChange={set(k)} required />
    </label>
  )

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col bg-paper">
      <section className="relative overflow-hidden bg-indigo-deep px-6 pt-8 pb-10 text-white">
        <Adire color="#2F3C99" opacity={0.5} />
        <div className="relative flex flex-col gap-8">
          <Logo />
          <h1 className="m-0 font-display text-[34px] leading-[1.05] font-bold tracking-tight">Make your account</h1>
        </div>
      </section>

      {API_MODE !== 'live' ? (
        <div className="flex flex-col gap-3 px-5 pt-6">
          <p className="m-0 rounded-2xl bg-white p-4 text-sm">Making an account needs the hospital system. In demo mode, use the demo patient.</p>
          <Link to="/sign-in" className="font-semibold text-indigo">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-1 flex-col gap-4 px-5 pt-6 pb-6">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white p-4">
            <span className="flex flex-col"><span className="text-[15px] font-semibold">I have been seen at the hospital before</span>
              <span className="text-[13px] text-muted">Use the app code the desk gave you, so your visits and results are in the app.</span></span>
            <input type="checkbox" role="switch" checked={seenBefore} onChange={() => setSeenBefore(!seenBefore)} className="h-6 w-6 shrink-0 accent-indigo" />
          </label>
          {seenBefore && (
            <div className="flex flex-col gap-3 rounded-2xl bg-white p-4">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Hospital number
                <input className={`${field} font-mono uppercase`} placeholder="PT-00000" value={f.hospitalNumber ?? ''} onChange={set('hospitalNumber')} required maxLength={20} autoCapitalize="characters" />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">App code from the desk
                <input className={`${field} font-mono uppercase tracking-widest`} placeholder="XXXX-XXXX" value={f.appCode ?? ''} onChange={set('appCode')} required maxLength={20} autoCapitalize="characters" autoComplete="off" />
              </label>
              <p className="m-0 text-[13px] text-muted">No code? Ask at the front desk with your ID. Without one, you can still make a new account.</p>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">{text('firstName', 'First name', 'text', 'given-name')}{text('lastName', 'Last name', 'text', 'family-name')}</div>
          {text('email', 'Email', 'email', 'email')}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Password
            <input className={field} type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required minLength={10} maxLength={72} aria-describedby="pw-hint" />
            <span id="pw-hint" className={`text-[13px] font-normal ${short ? 'text-alarm' : 'text-muted'}`}>At least 10 characters.</span>
          </label>
          {text('phoneNumber', 'Phone', 'tel', 'tel')}
          {text('address', 'Address', 'text', 'street-address')}
          {text('dateOfBirth', 'Date of birth', 'date', 'bday')}
          <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 p-0 text-sm font-semibold">Sex</legend>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              {([['FEMALE', 'Female'], ['MALE', 'Male'], ['OTHER', 'Other']] as const).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={f.gender === v} onClick={() => setF({ ...f, gender: v })}
                  className={`h-11 rounded-xl text-sm font-semibold ${f.gender === v ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{l}</button>
              ))}
            </div>
          </fieldset>
          <span className="pt-2 text-sm font-semibold text-muted">Someone we can call in an emergency</span>
          {text('emergencyContactName', 'Their name')}
          {text('emergencyContactRelationship', 'They are your…')}
          {text('emergencyContactPhone', 'Their phone', 'tel')}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white p-4">
            <span className="text-[15px]">Send me visit and medicine reminders by SMS or email</span>
            <input type="checkbox" role="switch" checked={f.reminders} onChange={() => setF({ ...f, reminders: !f.reminders })} className="h-6 w-6 accent-indigo" />
          </label>
          {error && (
            <p role="alert" className="m-0 flex gap-2 rounded-2xl bg-alarm-soft px-4 py-3 text-sm text-alarm"><span aria-hidden="true" className="font-bold">!</span>{error}</p>
          )}
          <Button type="submit" busy={busy}>Make my account</Button>
          <Link to="/sign-in" className="text-center font-semibold text-indigo">I already have an account</Link>
        </form>
      )}
    </div>
  )
}

export default SignUpPage
