import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Screen from '@/components/screen'
import { drName, useAppointment } from '@/modules/booking'
import { dayParts, hhmm, lagosToday } from '@/lib/time'
import { HOSPITAL } from '@/lib/demo/world'
import { API_MODE } from '@/lib/config'
import OnTheWayLive from './on-the-way-live'

type Opt = 'online' | 'move' | 'keep'

// Arrival sharing is opt-in, time only (never a map), for today only, and
// deleted when the person checks in. See the "Arriving" boards.
const OnTheWayDemo = () => {
  const { id } = useParams()
  const v = useAppointment(id).data
  const [step, setStep] = useState<'ask' | 'share' | 'off'>('ask')
  const [opt, setOpt] = useState<Opt | null>(null)
  const time = v ? hhmm(v.appointmentTime) : '13:00'
  // This screen is for the day of the visit; before then, name the day.
  const day = !v || v.appointmentDate === lagosToday() ? 'Today' : dayParts(v.appointmentDate).long
  const [h, m] = time.split(':').map(Number)
  const later = `${String(h + (m >= 30 ? 1 : 0)).padStart(2, '0')}:${m >= 30 ? '00' : '30'}`
  const startAt = `${String(Math.max(h - 2, 0)).padStart(2, '0')}:${String(m).padStart(2, '0')}`

  const OPTS: Array<[Opt, string, string, string]> = [
    ['online', `See ${drName(v?.doctorName)} online at ${time}`, 'Video or voice, from where you are', `Done. Your visit is online at ${time}. You can stop and wait somewhere safe.`],
    ['move', `Come at ${later} instead`, 'No extra cost', `Done. Your visit is now ${later}. Travel safe.`],
    ['keep', `I'll be there, keep ${time}`, 'The clinic holds your time', `Done. ${time} is held for you. Travel safe.`],
  ]
  const chosen = OPTS.find((o) => o[0] === opt)

  return (
    <Screen title={day} back={`/visits/${id}`}
      footer={(
        <div className="grid gap-2">
          {step === 'share' && opt === 'online'
            ? <Link to={`/visits/${id}/online`} className="flex h-14 items-center justify-center rounded-2xl bg-indigo text-base font-semibold text-white no-underline">Open the waiting room</Link>
            : step === 'share'
              ? <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${HOSPITAL.name}, ${HOSPITAL.city}`)}`} target="_blank" rel="noreferrer" className="flex h-14 items-center justify-center rounded-2xl bg-indigo text-base font-semibold text-white no-underline">Get directions</a>
              : <button type="button" onClick={() => { setStep('share'); setOpt(null) }} className="h-14 rounded-2xl bg-indigo text-base font-semibold text-white">{step === 'ask' ? `Yes, share for ${day === 'Today' ? 'today' : 'that day'}` : 'Share after all'}</button>}
          {step !== 'off' && <button type="button" onClick={() => { setStep('off'); setOpt(null) }} className="h-12 rounded-2xl font-semibold text-indigo">{step === 'share' ? 'Stop sharing' : 'No thanks'}</button>}
        </div>
      )}>
      <section className="flex items-center gap-3 rounded-3xl bg-white p-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-peach text-[13px] font-bold text-amber-ink">AO</span>
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">{day} <span className="font-mono">{time}</span> · {drName(v?.doctorName)}</span>
          <span className="text-[13px] text-muted">{v?.doctorDepartment ?? v?.doctorSpecialization ?? 'Clinic'} · ground floor</span>
        </span>
      </section>

      {step === 'ask' && (
        <>
          <h2 className="m-0 font-display text-2xl font-bold">Share how far you are, just for {day === 'Today' ? 'today' : 'that day'}?</h2>
          <p className="m-0 text-sm text-muted">The clinic sees "about 40 min away". Never a map, never where you are.</p>
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {[`Starts 2 hours before, at ${startAt}`, `Stops when you check in, and is deleted ${day === 'Today' ? 'today' : 'that day'}`, 'Uses very little data. Works on 3G.'].map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white p-4 text-[15px]">
                <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-mist text-[13px] font-bold text-indigo">{i + 1}</span>{t}
              </li>
            ))}
          </ol>
          <p className="m-0 text-center text-[13px] text-muted">No smartphone? We text you at {startAt}. Reply 1 if you are on the way.</p>
        </>
      )}

      {step === 'share' && (
        <>
          <section role="status" className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
            <span className="flex items-center gap-2 text-[13px] text-soft"><span className="h-2 w-2 rounded-full bg-kola" aria-hidden="true" />Sharing how far, until you arrive</span>
            <span className="font-display text-[28px] font-bold">About 2 hours away</span>
            <span className="text-sm text-soft">You may be about 20 minutes late. That's okay.</span>
          </section>
          {!opt ? (
            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 p-0 text-[15px] font-semibold">Traffic looks heavy. What works for you?</legend>
              {OPTS.map(([k, label, sub]) => (
                <button key={k} type="button" onClick={() => setOpt(k)} className="flex flex-col items-start gap-0.5 rounded-2xl bg-white px-4 py-3 text-left">
                  <span className="text-[15px] font-semibold">{label}</span>
                  <span className="text-[13px] text-muted">{sub}</span>
                </button>
              ))}
            </fieldset>
          ) : <p role="status" className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">{chosen![3]}</p>}
        </>
      )}

      {step === 'off' && (
        <p className="m-0 rounded-2xl bg-white px-4 py-3 text-sm text-muted">
          Not sharing. If you will be late, call <a href={`tel:${HOSPITAL.supportLine.replace(/\s/g, '')}`} className="font-semibold text-indigo">{HOSPITAL.supportLine}</a> or reply to our SMS.
        </p>
      )}
    </Screen>
  )
}

const OnTheWayPage = () => (API_MODE === 'live' ? <OnTheWayLive /> : <OnTheWayDemo />)

export default OnTheWayPage
