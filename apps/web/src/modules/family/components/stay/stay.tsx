import { useState } from 'react'
import { Link } from 'react-router'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import StayLive from './stay-live'
import { FAMILY, STAY } from '@/lib/demo/world'
import { naira, useConfirm } from '@ilera/ui'

const StayDemo = () => {
  const confirm = useConfirm()
  const m = FAMILY.find((f) => f.id === STAY.member)!
  const [day, setDay] = useState(STAY.days.length - 1)
  const [top, setTop] = useState(1)
  const [toppedUp, setToppedUp] = useState(false)
  const used = STAY.days.reduce((t, d) => t + d.lines.reduce((a, l) => a + l[1], 0), 0)
  const left = STAY.deposit - used
  const d = STAY.days[day]
  const dayTotal = d.lines.reduce((a, l) => a + l[1], 0)

  return (
    <Screen title="Hospital stay" back="/family">
      <p className="m-0 text-sm text-muted">Family view · {m.name} · {STAY.place} · day {STAY.day}</p>

      <section className="flex flex-col gap-2 rounded-3xl bg-indigo p-5 text-white">
        <span className="font-display text-[30px] leading-none font-bold">{naira(left)} left</span>
        <div className="h-2 overflow-hidden rounded-full bg-white/20" role="meter" aria-label="Deposit used" aria-valuemin={0} aria-valuemax={STAY.deposit} aria-valuenow={used}>
          <div className="h-full rounded-full bg-kola" style={{ width: `${Math.round((used / STAY.deposit) * 100)}%` }} />
        </div>
        <span className="text-[13px] text-soft">Deposit {naira(STAY.deposit)} · used {naira(used)}{left < 30000 && ' · runs out today, top up when you can'}</span>
      </section>

      <section className="flex gap-3 rounded-3xl bg-white p-5">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-mist text-[13px] font-bold text-indigo">NF</span>
        <span className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{STAY.nurse.name} · {STAY.nurse.time}</span>
          <span className="text-[15px] leading-relaxed">{STAY.nurse.note}</span>
        </span>
      </section>

      <Link to={`/family/${m.id}/consent`} className="flex items-center justify-between rounded-3xl bg-peach p-4 text-ink no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">Consent for her procedure</span>
          <span className="text-[13px] text-amber-ink">Pacemaker fitting · today 16:00</span>
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </Link>

      <Link to="/family/mama/trip" className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">Book her ride home</span>
          <span className="text-[13px] text-muted">A planned ambulance, with a nurse</span>
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </Link>

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
        <div role="tablist" aria-label="Day" className="flex gap-1.5">
          {STAY.days.map((x, i) => (
            <button key={x.label} type="button" role="tab" aria-selected={i === day} onClick={() => setDay(i)}
              className={`h-9 flex-1 rounded-xl text-sm ${i === day ? 'bg-indigo font-semibold text-white' : 'bg-paper text-muted'}`}>{x.label}</button>
          ))}
        </div>
        {d.lines.map(([name, n]) => (
          <div key={name} className="flex justify-between text-[15px]"><span>{name}</span><span className="font-mono">{naira(n)}</span></div>
        ))}
        <div className="flex justify-between border-t border-mist pt-3 font-semibold">
          <span>{d.label === 'Today' ? 'Today so far' : d.label}</span><span className="font-mono">{naira(dayTotal)}</span>
        </div>
      </section>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[13px] font-semibold text-muted">Top up the deposit</legend>
        <div className="grid grid-cols-3 gap-2">
          {STAY.topUps.map((n, i) => (
            <button key={n} type="button" aria-pressed={i === top} onClick={() => setTop(i)}
              className={`h-11 rounded-xl font-mono text-sm ${i === top ? 'border-2 border-indigo bg-mist text-indigo' : 'bg-white'}`}>{naira(n)}</button>
          ))}
        </div>
      </fieldset>
      {toppedUp
        ? <p role="status" className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">Demo: {naira(STAY.topUps[top])} top up would open the payment screen.</p>
        : <button type="button" onClick={async () => { if (await confirm({ title: `Top up ${naira(STAY.topUps[top])}?`, body: 'It is paid to the hospital now.', yes: 'Top up' })) { setToppedUp(true) } }} className="h-[52px] rounded-2xl bg-indigo font-semibold text-white">Top up {naira(STAY.topUps[top])}</button>}
      <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">
        She will never be kept from going home because of the bill. If money is tight, ask for a payment plan at the desk.
      </p>
    </Screen>
  )
}

const StayPage = () => (API_MODE === 'live' ? <StayLive /> : <StayDemo />)

export default StayPage
