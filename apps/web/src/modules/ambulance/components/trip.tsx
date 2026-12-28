import { useState } from 'react'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import TripLive from './trip-live'
import { FAMILY, HMO, STAY } from '@/lib/demo/world'
import { naira, useConfirm } from '@ilera/ui'

const KINDS = {
  home: { label: 'Going home', sub: 'After she leaves the ward', to: '4 Ogui Road · 8 km', price: 25000 },
  move: { label: 'To another hospital', sub: 'A transfer the doctor asked for', to: 'Teaching hospital, Ituku-Ozalla · 21 km', price: 42000 },
  test: { label: 'For dialysis or a test', sub: 'There and back the same day', to: 'Kidney centre, Ogui · 3 km, and back', price: 18000 },
} as const
type Kind = keyof typeof KINDS
const TIMES = ['Today 16:00', 'Today 17:30', 'Tomorrow 09:00']

// A planned (not emergency) trip, paid before the day.
const TripDemo = () => {
  const confirm = useConfirm()
  const m = FAMILY.find((f) => f.id === STAY.member)!
  const [kind, setKind] = useState<Kind>('home')
  const [time, setTime] = useState(TIMES[2])
  const [booked, setBooked] = useState(false)
  const k = KINDS[kind]

  return (
    <Screen title="Book a trip" back={`/family/${m.id}/stay`}
      footer={(
        <div className="grid gap-1 text-center">
          <button type="button" onClick={async () => { if (booked || await confirm({ title: `Pay ${naira(k.price)} and book?`, body: 'The receipt is sent to your phone.', yes: 'Pay and book' })) { setBooked(!booked) } }}
            className={`h-14 rounded-2xl text-base font-semibold ${booked ? 'border-[1.5px] border-indigo bg-white text-indigo' : 'bg-indigo text-white'}`}>
            {booked ? `✓ Booked · ${time} · receipt sent` : `Pay ${naira(k.price)} and book`}
          </button>
          <span className="text-[13px] text-muted">{kind === 'move' ? `Doctor-ordered transfers can go to ${HMO} first` : 'Card, transfer or HMO'}</span>
        </div>
      )}>
      <p className="m-0 text-sm text-muted">For {m.name}</p>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 font-display text-xl font-bold">What is the trip for?</legend>
        {(Object.keys(KINDS) as Kind[]).map((id) => (
          <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => { setKind(id); setBooked(false) }}
            className={`flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left ${kind === id ? 'bg-ink text-white' : 'bg-white text-ink'}`}>
            <span className="text-[15px] font-semibold">{KINDS[id].label}</span>
            <span className={`text-[13px] ${kind === id ? 'text-soft' : 'text-muted'}`}>{KINDS[id].sub}</span>
          </button>
        ))}
      </fieldset>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[13px] font-semibold text-muted">When</legend>
        <div className="grid grid-cols-3 gap-2">
          {TIMES.map((t) => (
            <button key={t} type="button" role="radio" aria-checked={time === t} onClick={() => { setTime(t); setBooked(false) }}
              className={`h-11 rounded-xl text-[13px] font-semibold ${time === t ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{t}</button>
          ))}
        </div>
      </fieldset>
      <section className="flex flex-col gap-2 rounded-3xl bg-white p-5 text-[15px]">
        <div className="flex justify-between gap-3"><span className="text-muted">From</span><span className="text-right">{STAY.place}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted">To</span><span className="text-right">{k.to}</span></div>
        <div className="flex justify-between gap-3 border-t border-mist pt-2 font-semibold"><span>Trip</span><span className="font-mono">{naira(k.price)}</span></div>
      </section>
      <p className="m-0 text-sm text-muted">A nurse rides along. Planned trips are paid before the day.</p>
    </Screen>
  )
}

const TripPage = () => (API_MODE === 'live' ? <TripLive /> : <TripDemo />)

export default TripPage
