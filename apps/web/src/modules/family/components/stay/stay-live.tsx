import { ErrorCard, Loading, naira } from '@ilera/ui'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Screen from '@/components/screen'
import { useFamily, useStay } from '../../hooks/use-family'

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

// Family following a stay: where they are, the day, and (when the bill is shared) what was charged each day.
const StayLive = () => {
  const { id } = useParams()
  const stay = useStay(id)
  const family = useFamily()
  const [day, setDay] = useState<number | null>(null)

  if (stay.isPending) return <Screen title="Hospital stay" back="/family"><Loading label="Loading the stay" /></Screen>
  if (stay.isError) return <Screen title="Hospital stay" back="/family"><ErrorCard title="We could not load this stay." body={stay.error.message} /></Screen>
  const s = stay.data
  const canTrip = family.data?.iActFor.find((l) => l.personId === id)?.access.ambulance ?? false
  const pick = day ?? s.days.length - 1
  const d = s.days[pick]

  return (
    <Screen title="Hospital stay" back="/family">
      <p className="m-0 text-sm text-muted">Family view · {s.name} · {s.ward}{s.bed ? `, ${s.bed}` : ''} · day {s.day}</p>

      {s.dueKobo !== null && (
        <section className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
          <span className="text-[13px] text-soft">Left to pay</span>
          <span className="font-display text-[30px] leading-none font-bold">{naira(s.dueKobo / 100)}</span>
          <Link to={`/family/${s.memberId}/bill`} className="mt-2 self-start rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold text-white no-underline">See the bill</Link>
        </section>
      )}

      {s.consentsToSign.length > 0 && (
        <p className="m-0 rounded-2xl bg-peach px-4 py-3 text-sm text-amber-ink">A consent for a procedure is waiting for {s.name.split(' ')[0]} to sign on their own phone, with a nurse.</p>
      )}

      {s.days.length > 0 ? (
        <section className="flex flex-col gap-3 rounded-3xl bg-white p-5">
          <div role="tablist" aria-label="Day" className="flex gap-1.5 overflow-x-auto">
            {s.days.map((x, i) => (
              <button key={x.day} type="button" role="tab" aria-selected={i === pick} onClick={() => setDay(i)}
                className={`h-9 flex-1 rounded-xl px-2 text-sm whitespace-nowrap ${i === pick ? 'bg-indigo font-semibold text-white' : 'bg-paper text-muted'}`}>{dayLabel(x.day)}</button>
            ))}
          </div>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-[15px]">
            {d.lines.map((l, i) => <li key={`${l}-${i}`}>{l}</li>)}
          </ul>
          <div className="flex justify-between border-t border-mist pt-3 font-semibold"><span>{dayLabel(d.day)}</span>{d.kobo !== null && <span className="font-mono">{naira(d.kobo / 100)}</span>}</div>
        </section>
      ) : <p className="m-0 text-sm text-muted">Nothing has been charged for this stay yet. Each night on the ward is added just after midnight.</p>}

      {canTrip && <Link to={`/family/${s.memberId}/trip`} className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex flex-col"><span className="text-[15px] font-semibold">Book a trip</span><span className="text-[13px] text-muted">An ambulance home, to a test or to another hospital</span></span>
        <span aria-hidden="true">›</span>
      </Link>}

      <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">
        They will never be kept from going home because of the bill. If money is tight, ask for a payment plan at the desk.
      </p>
    </Screen>
  )
}

export default StayLive
