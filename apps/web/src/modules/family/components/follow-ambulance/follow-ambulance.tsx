import { useState } from 'react'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import FollowAmbulanceLive from './follow-ambulance-live'
import { HOSPITAL } from '@/lib/demo/world'

const TABS = ['Coming', 'CPR', 'On the way', 'Arrived'] as const

// A family member following an ambulance for Papa. Four moments of one job.
const FollowAmbulanceDemo = () => {
  const [t, setT] = useState(0)
  const [pidgin, setPidgin] = useState(false)
  const [shared, setShared] = useState(false)

  return (
    <Screen title="Papa · AMB-2" back="/family">
      <div role="tablist" aria-label="Moment" className="grid grid-cols-4 gap-1.5">
        {TABS.map((label, i) => (
          <button key={label} type="button" role="tab" aria-selected={t === i} onClick={() => setT(i)}
            className={`h-9 rounded-full px-1 text-[13px] font-semibold ${t === i ? 'bg-ink text-white' : 'border border-line bg-white text-ink'}`}>{label}</button>
        ))}
      </div>

      {t === 0 && (
        <>
          <section className="flex flex-col gap-3 rounded-3xl bg-indigo p-5 text-white">
            <span className="font-display text-[30px] leading-tight font-bold">Help is coming. 12 min.</span>
            <span className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-peach text-[13px] font-bold text-amber-ink">CG</span>
              <span className="text-sm text-soft"><span className="font-semibold text-white">Chidi and Grace</span> · white van, orange stripe, AMB-2</span>
            </span>
          </section>
          <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">This is free. Nobody will ask you for money before treating him.</p>
          <section className="rounded-3xl bg-white p-5 text-[15px] leading-relaxed">Keep him sitting up and still. Open the gate. If he stops breathing, press the red button.</section>
          <button type="button" onClick={() => setT(1)} className="h-14 rounded-2xl bg-alarm text-base font-semibold text-white">He stopped breathing</button>
        </>
      )}

      {t === 1 && (
        <section className="flex flex-col items-center gap-4 rounded-3xl bg-ink p-6 text-center text-white">
          <span className="text-[13px] text-soft">Nurse Funke is still on the line</span>
          <span className="cpr-beat flex h-40 w-40 flex-col items-center justify-center rounded-full bg-alarm">
            <span className="font-display text-3xl font-bold">Push</span>
            <span className="text-sm">with the beat</span>
          </span>
          <span className="text-[15px]">{pidgin ? 'Press am hard and fast. No stop until the ambulance people take over.' : 'Push hard and fast. Do not stop until the crew takes over.'}</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm">Van in 6 min · you are doing it right</span>
          <button type="button" onClick={() => setPidgin(!pidgin)} className="h-10 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white">{pidgin ? 'Show in English' : 'Show in Pidgin'}</button>
        </section>
      )}

      {t === 2 && (
        <>
          <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <span className="text-[13px] text-muted"><span className="font-mono">14:35</span> · from Dr Okafor</span>
            <span className="font-display text-xl font-bold">His heart is beating again. We are taking him to the Teaching hospital.</span>
            <span className="text-sm text-muted">They have the heart lab he needs, ready at 15:00. You are in the front with Chidi.</span>
          </section>
          <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
            <span className="text-[15px] font-semibold">What to bring for him</span>
            <span className="text-sm text-muted">His medicines (amlodipine) · ID or NIN · his phone · a wrapper</span>
          </section>
          <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <span className="text-[15px] font-semibold">Your brothers can follow too</span>
            <span className="text-sm text-muted">They see the same updates, so your phone stays free.</span>
            <button type="button" aria-pressed={shared} onClick={() => setShared(!shared)}
              className={`h-12 rounded-2xl font-semibold ${shared ? 'border-[1.5px] border-indigo bg-mist text-indigo' : 'bg-indigo text-white'}`}>
              {shared ? '✓ Link sent' : 'Send them the link'}
            </button>
          </section>
        </>
      )}

      {t === 3 && (
        <>
          <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
            <span className="font-display text-xl font-bold">He is with Dr Ude's heart team.</span>
            <span className="text-sm text-muted">The procedure takes about an hour. A nurse will come to you in the family room, first floor, by the lift.</span>
          </section>
          <section className="flex flex-col gap-1 rounded-3xl bg-peach p-5">
            <span className="font-display text-xl font-bold">Your CPR kept him alive.</span>
            <span className="text-sm text-amber-ink">The crew said so in the handover.</span>
          </section>
          <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
            <span className="text-[15px] font-semibold">If you need someone</span>
            <a href={`tel:${HOSPITAL.supportLine.replace(/\s/g, '')}`} className="text-sm font-semibold text-indigo">{HOSPITAL.supportLine} · open all night</a>
          </section>
          <p className="m-0 text-center text-[13px] text-muted">Your location stopped sharing at 14:58. It is deleted after 24 hours.</p>
        </>
      )}
    </Screen>
  )
}

const FollowAmbulancePage = () => (API_MODE === 'live' ? <FollowAmbulanceLive /> : <FollowAmbulanceDemo />)

export default FollowAmbulancePage
