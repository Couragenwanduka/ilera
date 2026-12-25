import { useState } from 'react'
import { Link } from 'react-router'
import Screen from '../../components/Screen'
import { HOSPITAL } from '../../lib/demo/world'
import { API_MODE } from '../../lib/config'
import AmbulanceLive from './live/AmbulanceLive'

const WHAT = ['Chest pain', "Can't breathe", 'Bleeding', 'Fainted', 'Accident', 'Baby coming']

const chip = (on: boolean) => `rounded-xl px-3 text-sm font-semibold ${on ? 'bg-ink text-white' : 'bg-white text-ink'}`

// Asking for an emergency ambulance. Location is shared only for this trip,
// and nothing here ever asks for payment.
const AmbulanceDemo = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [who, setWho] = useState('Me')
  const [what, setWhat] = useState<string | null>(null)
  const [shared, setShared] = useState(false)
  const ok = step !== 1 || !!what

  const main = () => {
    if (step === 1 && what) setStep(2)
    else if (step === 2) { if (shared) setStep(3); else setShared(true) }
    else if (step === 3) { setStep(1); setWhat(null); setShared(false) }
  }
  const mainText = step === 1 ? (what ? 'Next' : 'Pick what is wrong') : step === 2 ? (shared ? 'Send the ambulance request' : 'Yes, share for this trip') : 'Start again'

  return (
    <Screen title="Ambulance" back="/"
      footer={(
        <div className="grid gap-2 text-center">
          <button type="button" onClick={main} disabled={!ok} className={`h-14 rounded-2xl text-base font-semibold ${ok ? 'bg-alarm text-white' : 'bg-mist text-muted'}`}>{mainText}</button>
          <a href={`tel:${HOSPITAL.emergencyLine}`} className="font-semibold text-alarm">Or call {HOSPITAL.emergencyLine}</a>
          <Link to="/ambulance/no-internet" className="text-[13px] text-muted">No data? Dial <span className="font-mono">{HOSPITAL.ussd}</span> from any phone, or use SMS</Link>
        </div>
      )}>
      {step === 1 && (
        <>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-xl font-bold">Who is it for?</legend>
            <div role="radiogroup" className="flex gap-2">
              {['Me', 'Someone else'].map((n) => <button key={n} type="button" role="radio" aria-checked={who === n} onClick={() => setWho(n)} className={`h-10 ${chip(who === n)}`}>{n}</button>)}
            </div>
          </fieldset>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-xl font-bold">What is wrong?</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              {WHAT.map((n) => <button key={n} type="button" role="radio" aria-checked={what === n} onClick={() => setWhat(n)} className={`h-12 ${chip(what === n)}`}>{n}</button>)}
            </div>
          </fieldset>
        </>
      )}

      {step === 2 && (
        <>
          <h2 className="m-0 font-display text-2xl font-bold">Share where you are, for this trip only?</h2>
          <p className="m-0 text-sm text-muted">The crew needs to find you. It stops when you reach the hospital and is deleted after.</p>
          {shared && (
            <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <span className="text-[13px] font-semibold text-safe-ink">✓ Found you · 6.2 km from the hospital</span>
              <span className="text-[15px] font-semibold">12 Zik Avenue, Independence Layout</span>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                A landmark helps the driver
                <input placeholder="e.g. opposite the blue church" className="h-12 rounded-2xl border-[1.5px] border-line bg-paper px-4 text-base font-normal outline-none focus:border-indigo" />
              </label>
            </section>
          )}
        </>
      )}

      {step === 3 && (
        <section role="status" className="flex flex-col gap-3 rounded-3xl bg-white p-5">
          <span className="font-display text-2xl font-bold text-safe-ink">✓ Request sent</span>
          <span className="text-[15px] leading-relaxed">Nurse Funke is calling you now to check, and an ambulance is being picked. Keep your phone close.</span>
          <Link to="/family/papa/ambulance" className="flex h-12 items-center justify-center rounded-2xl bg-indigo font-semibold text-white no-underline">Follow the ambulance</Link>
          <span className="rounded-xl bg-safe px-3 py-2 text-sm font-semibold text-safe-ink">No payment is needed now.</span>
        </section>
      )}
    </Screen>
  )
}

const AmbulancePage = () => (API_MODE === 'live' ? <AmbulanceLive /> : <AmbulanceDemo />)

export default AmbulancePage
