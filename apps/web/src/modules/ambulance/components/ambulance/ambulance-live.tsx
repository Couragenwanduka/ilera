import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import Screen from '../../../components/Screen'
import type { Trip } from '../../../lib/api/ambulance'
import { HOSPITAL } from '../../../lib/demo/world'
import { lagosDayTime } from '../../../lib/time'
import { useAskForAmbulance, useMyTrip } from '../queries'

const WHAT = ['Chest pain', "Can't breathe", 'Bleeding', 'Fainted', 'Accident', 'Baby coming']
const chip = (on: boolean) => `rounded-xl px-3 text-sm font-semibold ${on ? 'bg-ink text-white' : 'bg-white text-ink'}`
const OPEN = ['NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING']

const time = (iso: string | null) => (iso ? lagosDayTime(iso).split(', ')[1] : null)

const Tracker = ({ t, onAgain }: { t: Trip; onAgain: () => void }) => {
  const steps: Array<[string, string | null, string]> = [
    ['Request sent', time(t.createdAt), 'A nurse is calling you to check. Keep your phone close.'],
    [t.van ? `${t.van} is on the way` : 'Ambulance on the way', time(t.dispatchedAt), t.crew.length ? `${t.crew.join(' and ')} are coming.` : 'Open the gate and turn on a light if you can.'],
    ['The crew is with you', time(t.onSceneAt), ''],
    [`Going to ${t.destination === 'This hospital' ? HOSPITAL.name : t.destination}`, time(t.transportingAt), ''],
    ['Arrived', time(t.atHospitalAt), ''],
  ]
  const at = [t.createdAt, t.dispatchedAt, t.onSceneAt, t.transportingAt, t.atHospitalAt].filter(Boolean).length
  const ended = t.status === 'CANCELLED' || t.status === 'PASSED_ON'
  return (
    <>
      {ended ? (
        <section role="status" className="flex flex-col gap-2 rounded-3xl bg-white p-5">
          <span className="font-display text-xl font-bold">{t.status === 'PASSED_ON' ? 'Another ambulance service is coming' : 'This request was closed'}</span>
          <span className="text-[15px]">{t.status === 'PASSED_ON' ? 'They were closer. The nurse tells you who is coming. If anything gets worse, call now.' : 'If you still need help, call now or ask again.'}</span>
          <a href={`tel:${HOSPITAL.emergencyLine}`} className="flex h-12 items-center justify-center rounded-2xl bg-alarm font-semibold text-white no-underline">Call {HOSPITAL.emergencyLine}</a>
          <button type="button" onClick={onAgain} className="h-12 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Ask for an ambulance again</button>
        </section>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
          {steps.map(([title, when, sub], i) => {
            const done = i < at
            const now = i === at - 1 && OPEN.includes(t.status)
            return (
              <li key={title} className={`flex gap-3 rounded-3xl p-4 ${now ? 'bg-indigo text-white' : 'bg-white'} ${done ? '' : 'opacity-50'}`}>
                <span aria-hidden="true" className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full text-sm font-bold ${done ? (now ? 'bg-white text-indigo' : 'bg-safe text-safe-ink') : 'bg-mist'}`}>{done ? '✓' : ''}</span>
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[15px] font-semibold">{title}</span>
                  {now && sub && <span className="text-[13px] opacity-90">{sub}</span>}
                </span>
                {when && <span className="font-mono text-[13px]">{when}</span>}
              </li>
            )
          })}
        </ol>
      )}
      <p className="m-0 text-[13px] text-muted">{t.reference} · {t.complaint} · {t.locationText}</p>
      <span className="rounded-xl bg-safe px-3 py-2 text-sm font-semibold text-safe-ink">No payment is needed now.</span>
      {!OPEN.includes(t.status) && !ended && <button type="button" onClick={onAgain} className="h-12 rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Ask for an ambulance again</button>}
    </>
  )
}

// Asking for an emergency ambulance, with real data. Nothing here asks for money, and
// sending never asks "are you sure".
const AmbulanceLive = () => {
  const trip = useMyTrip()
  const ask = useAskForAmbulance()
  const [again, setAgain] = useState(false)
  const [other, setOther] = useState(false)
  const [what, setWhat] = useState<string | null>(null)
  const [where, setWhere] = useState('')
  const [phone, setPhone] = useState('')
  const [pin, setPin] = useState<{ lat: number; lng: number } | 'finding' | 'failed' | null>(null)

  const share = () => {
    if (!navigator.geolocation) { setPin('failed'); return }
    setPin('finding')
    navigator.geolocation.getCurrentPosition((p) => setPin({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setPin('failed'), { enableHighAccuracy: true, timeout: 15_000 })
  }
  const send = () => {
    if (!what || !where.trim()) return
    const coords = pin && typeof pin === 'object' ? { latitude: pin.lat, longitude: pin.lng } : {}
    ask.mutate({ complaint: what, forSomeoneElse: other, locationText: where.trim(), phone: phone.trim() || undefined, ...coords }, { onSuccess: () => setAgain(false) })
  }

  const showTrip = trip.data && !again
  return (
    <Screen title="Ambulance" back="/"
      footer={!showTrip && (
        <div className="grid gap-2 text-center">
          <button type="button" onClick={send} disabled={!what || !where.trim() || ask.isPending} className="h-14 rounded-2xl bg-alarm text-base font-semibold text-white disabled:bg-mist disabled:text-muted">
            {ask.isPending ? 'Sending…' : !what ? 'Pick what is wrong' : !where.trim() ? 'Say where you are' : 'Send the ambulance request'}
          </button>
          <a href={`tel:${HOSPITAL.emergencyLine}`} className="font-semibold text-alarm">Or call {HOSPITAL.emergencyLine}</a>
          <Link to="/ambulance/no-internet" className="text-[13px] text-muted">No data? Dial <span className="font-mono">{HOSPITAL.ussd}</span> from any phone, or use SMS</Link>
        </div>
      )}>
      {trip.isPending && <Loading label="Checking for a request" />}
      {trip.isError && <ErrorCard title="We could not check for a request." body={trip.error.message} safe={`If this is an emergency, call ${HOSPITAL.emergencyLine} now.`} />}
      {showTrip && <Tracker t={trip.data!} onAgain={() => { setAgain(true); setWhat(null); setWhere(''); setPin(null) }} />}
      {!trip.isPending && !showTrip && (
        <>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-xl font-bold">Who is it for?</legend>
            <div role="radiogroup" className="flex gap-2">
              {([[false, 'Me'], [true, 'Someone else']] as const).map(([v, n]) => <button key={n} type="button" role="radio" aria-checked={other === v} onClick={() => setOther(v)} className={`h-10 ${chip(other === v)}`}>{n}</button>)}
            </div>
          </fieldset>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="mb-2 p-0 font-display text-xl font-bold">What is wrong?</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-2">
              {WHAT.map((n) => <button key={n} type="button" role="radio" aria-checked={what === n} onClick={() => setWhat(n)} className={`h-12 ${chip(what === n)}`}>{n}</button>)}
            </div>
          </fieldset>
          <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
            <span className="font-display text-xl font-bold">Where are you?</span>
            <button type="button" onClick={share} disabled={pin === 'finding'} className="h-12 rounded-2xl border-[1.5px] border-line bg-paper font-semibold text-ink">
              {pin === 'finding' ? 'Finding you…' : pin && typeof pin === 'object' ? '✓ Location shared for this trip' : 'Share my location for this trip'}
            </button>
            {pin === 'failed' && <span className="text-sm text-muted">We could not find you. Write the address and a landmark below.</span>}
            <span className="text-[13px] text-muted">Only the control room and the crew see it, for this trip.</span>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Address and a landmark
              <input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="e.g. 12 Zik Avenue, opposite the blue church" className="h-12 rounded-2xl border-[1.5px] border-line bg-paper px-4 text-base font-normal outline-none focus:border-indigo" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              A phone the nurse can call
              <input value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" className="h-12 rounded-2xl border-[1.5px] border-line bg-paper px-4 text-base font-normal outline-none focus:border-indigo" />
            </label>
          </section>
          {ask.isError && <ErrorCard title="The request did not send." body={ask.error.message} safe={`Call ${HOSPITAL.emergencyLine} now. Nothing you wrote is lost.`} />}
          <span className="rounded-xl bg-safe px-3 py-2 text-sm font-semibold text-safe-ink">No payment is needed now.</span>
        </>
      )}
    </Screen>
  )
}

export default AmbulanceLive
