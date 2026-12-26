import { Adire, Logo } from '@ilera/ui'
import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Avatar } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { isLive } from '@/lib/config'
import { DEMO_STAFF, demoStaffFor, homeFor, staffSession, useStaff } from '@/lib/session'
import { staffFrom } from '../lib/format'
import { authApi } from '../api'

type Step = 'id' | 'qr' | 'pin'
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

// Staff sign in on a shared ward computer: staff ID then a 6-digit PIN, a badge tap, or a QR from your phone.
// Demo: any staff ID and any 6 digits sign in as Dr Okafor.
// Live: the staff ID and PIN are checked by the API; five wrong PINs lock the ID for 15 minutes.
const SignInPage = () => {
  const [params] = useSearchParams()
  const locked = params.get('locked') === '1'
  const staff = useStaff()
  const navigate = useNavigate()
  // The website's "See the nurse screens" links pass ?as=<demo staff ID> to skip straight to the PIN.
  const as = DEMO_STAFF.find((s) => s.id === params.get('as'))?.id ?? ''
  const [step, setStep] = useState<Step>(locked || as ? 'pin' : 'id')
  const [id, setId] = useState(as)
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // In live mode we only know who you are once the PIN is checked.
  const who = locked && staff ? staff : isLive ? null : demoStaffFor(id)
  const staffNumber = locked && staff ? staff.id : id.trim().toUpperCase()
  const finish = useCallback(async () => {
    if (!isLive) {
      const demo = who ?? demoStaffFor(id)
      staffSession.signIn(demo)
      navigate(homeFor(demo.role), { replace: true })
      return
    }
    setBusy(true)
    setError(null)
    try {
      const signedIn = staffFrom(await authApi.staffLogin(staffNumber, pin))
      staffSession.signIn(signedIn)
      navigate(homeFor(signedIn.role), { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not sign you in.')
      setPin('')
    } finally {
      setBusy(false)
    }
  }, [navigate, who, id, staffNumber, pin])
  const press = (k: string) => {
    if (!k) return
    setError(null)
    setPin((p) => (k === 'del' ? p.slice(0, -1) : (p + k).slice(0, 6)))
  }

  // Six digits sign you in. The number keys on a keyboard work too.
  useEffect(() => {
    if (pin.length !== 6 || busy) return
    const t = window.setTimeout(() => { void finish() }, 250)
    return () => window.clearTimeout(t)
  }, [pin, finish, busy])
  useEffect(() => {
    if (step !== 'pin') return
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) { setError(null); setPin((p) => (p + e.key).slice(0, 6)) }
      if (e.key === 'Backspace') setPin((p) => p.slice(0, -1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  if (staff && !locked && (!as || staff.id === as)) return <Navigate to={homeFor(staff.role)} replace />

  return (
    <div className="grid min-h-full lg:grid-cols-[1fr_1.1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-indigo-deep p-10 text-white lg:flex">
        <Adire color="#2B3690" opacity={0.6} />
        <Logo className="relative" />
        <div className="relative flex flex-col gap-3">
          <p className="font-display text-[40px] leading-tight font-bold">Good to have you on shift.</p>
          <p className="max-w-sm text-[#C9D2F5]">Staff sign in for doctors, nurses, pharmacy and admin.</p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-[#C9D2F5]">Shared computer · locks after 2 minutes with no use</p>
      </section>

      <section className="flex items-center justify-center bg-desk p-6">
        <div className="panel flex w-full max-w-[420px] flex-col gap-5 p-7">
          {step === 'id' && (
            <>
              <h1 className="font-display text-[28px] font-bold">Sign in</h1>
              <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (id.trim()) { setPin(''); setStep('pin') } }}>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">Staff ID or phone number
                  <input className={`${inputCls} font-mono`} value={id} onChange={(e) => setId(e.target.value)} placeholder="ENU-0000" autoComplete="username" />
                </label>
                <button className={btn.primary} disabled={!id.trim()}>Continue</button>
              </form>
              {!isLive && <>
              <p className="text-center text-sm text-muted">or</p>
              <button type="button" className={`${btn.secondary} h-auto flex-col py-3`} onClick={() => { void finish() }}>
                Tap your badge<span className="text-[13px] font-normal text-muted">On the reader by the screen</span>
              </button>
              <button type="button" className={`${btn.secondary} h-auto flex-col py-3`} onClick={() => setStep('qr')}>
                Scan with your phone<span className="text-[13px] font-normal text-muted">If you are signed in there</span>
              </button>
              <div className="flex flex-col gap-2 rounded-xl bg-mist/70 px-3.5 py-3 text-[13px] text-muted">
                <p>Demo: pick who you are, then type any 6 digits.</p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_STAFF.map((s) => (
                    <button key={s.id} type="button" className="rounded-lg bg-white px-3 py-1.5 font-semibold text-indigo" onClick={() => { setId(s.id); setPin(''); setStep('pin') }}>
                      {s.short} · <span className="font-mono">{s.id}</span>
                    </button>
                  ))}
                </div>
              </div>
              </>}
            </>
          )}

          {step === 'qr' && (
            <>
              <h1 className="font-display text-[28px] font-bold">Scan with your phone</h1>
              <p className="text-muted">Open Ìlera on your phone and scan this.</p>
              <button type="button" onClick={() => { void finish() }} aria-label="Demo: pretend the phone scanned the code" className="mx-auto grid h-48 w-48 grid-cols-8 gap-0.5 rounded-2xl border-[1.5px] border-line bg-white p-3">
                {Array.from({ length: 64 }, (_, i) => <span key={i} className={(i * 7 + (i >> 3) * 3) % 5 < 2 ? 'bg-ink' : ''} />)}
              </button>
              <p className="text-center text-sm text-muted">The code changes every 30 seconds</p>
              <button type="button" className={btn.secondary} onClick={() => setStep('id')}>Use my staff ID instead</button>
            </>
          )}

          {step === 'pin' && (
            <>
              {locked && <p className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]">Locked after 2 minutes with no use. Your work is kept.</p>}
              <div className="flex items-center gap-3">
                {who ? <>
                  <Avatar ini={who.ini} kind={who.role === 'Nurse' ? 'nurse' : 'patient'} size={44} />
                  <span className="flex flex-1 flex-col"><span className="font-semibold">{who.name}</span><span className="text-[13px] text-muted">{who.unit} · {who.id}</span></span>
                </> : <span className="flex flex-1 flex-col"><span className="text-[13px] text-muted">Staff ID</span><span className="font-mono font-semibold">{staffNumber}</span></span>}
                <button type="button" className="text-sm font-semibold text-indigo" onClick={() => { staffSession.signOut(); setPin(''); setStep('id') }}>Not me</button>
              </div>
              <p className="text-[15px] font-semibold">Your 6-digit PIN</p>
              {error && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{error}</p>}
              {busy && <p role="status" className="text-center text-sm text-muted">Checking…</p>}
              <div className="flex justify-center gap-3" role="status" aria-label={`${pin.length} of 6 digits entered`}>
                {Array.from({ length: 6 }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full ${i < pin.length ? 'bg-indigo' : 'border-2 border-[#B9BED6]'}`} />)}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {KEYS.map((k, i) => (
                  <button key={i} type="button" onClick={() => press(k)} aria-label={k === 'del' ? 'Delete' : k} disabled={!k}
                    className={`h-14 rounded-2xl text-xl font-semibold ${k ? 'border-[1.5px] border-line bg-white hover:border-indigo' : 'invisible'}`}>
                    {k === 'del' ? '⌫' : k}
                  </button>
                ))}
              </div>
              <p className="text-center text-[13px] text-muted">Forgot your PIN? Ask a ward lead or the admin to reset it.</p>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

export default SignInPage
