import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { useParams } from 'react-router'
import Screen from '@/components/screen'
import { useFamily } from '@/modules/family'
import { useBookTrip, useCancelPlannedTrip, usePlannedTrips } from '../hooks/use-ambulance'
import type { PlannedTrip } from '../types'

const KINDS = {
  HOME: { label: 'Going home', sub: 'After they leave the ward' },
  TRANSFER: { label: 'To another hospital', sub: 'A transfer the doctor asked for' },
  TEST: { label: 'For dialysis or a test', sub: 'There and back the same day' },
} as const
type Kind = keyof typeof KINDS
const STATUS = { REQUESTED: 'Waiting for the desk to confirm', CONFIRMED: 'Confirmed', DONE: 'Done', CANCELLED: 'Cancelled' } as const

const lagos = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
/** "2026-12-29T09:00" typed in Lagos (UTC+1 all year) to an instant. */
const fromLagos = (local: string) => `${local}:00+01:00`
/** The earliest time to offer: 2 hours from now, in Lagos, for the input's min. */
const earliest = () => new Date(Date.now() + 2 * 3_600_000 + 3_600_000).toISOString().slice(0, 16)

const TripLine = ({ t }: { t: PlannedTrip }) => {
  const confirm = useConfirm()
  const cancel = useCancelPlannedTrip()
  const open = t.status === 'REQUESTED' || t.status === 'CONFIRMED'
  return (
    <li className="flex flex-col gap-1 rounded-2xl bg-white p-4 text-[15px]">
      <span className="font-semibold">{lagos(t.pickupAt)} · {KINDS[t.kind].label}</span>
      <span className="text-[13px] text-muted">{t.fromPlace} → {t.toPlace}{t.andBack ? ', and back' : ''}</span>
      <span className="text-[13px]">{STATUS[t.status]}{t.van ? ` · ${t.van}` : ''}{t.cancelReason ? ` · ${t.cancelReason}` : ''} · <span className="font-mono">{t.reference}</span></span>
      {open && (
        <button type="button" className="mt-1 self-start rounded-xl border border-mist px-3 py-2 text-sm font-semibold" disabled={cancel.isPending}
          onClick={async () => { if (await confirm({ title: 'Cancel this trip?', body: 'The desk is told at once.', yes: 'Cancel the trip' })) cancel.mutate(t.id) }}>
          Cancel the trip
        </button>
      )}
      {cancel.isError && <p role="alert" className="m-0 text-sm text-alarm">! {cancel.error.message}</p>}
    </li>
  )
}

// A planned (not emergency) trip for a family member. The desk confirms a van; nothing is charged yet.
const TripLive = () => {
  const { id } = useParams()
  const family = useFamily()
  const trips = usePlannedTrips(id)
  const book = useBookTrip()
  const [min] = useState(earliest)
  const [kind, setKind] = useState<Kind>('HOME')
  const [at, setAt] = useState('')
  const [from, setFrom] = useState('This hospital')
  const [to, setTo] = useState('')
  const [andBack, setAndBack] = useState(false)
  const [needs, setNeeds] = useState('')
  const name = family.data?.iActFor.find((l) => l.personId === id)?.name
  const ready = at && from.trim() && to.trim()

  return (
    <Screen title="Book a trip" back={`/family/${id}/stay`}
      footer={(
        <div className="grid gap-1 text-center">
          <button type="button" disabled={!ready || book.isPending}
            onClick={() => book.mutate({ patientId: id!, kind, pickupAt: fromLagos(at), fromPlace: from.trim(), toPlace: to.trim(), andBack, needs: needs.trim() || undefined },
              { onSuccess: () => { setAt(''); setTo(''); setNeeds('') } })}
            className="h-14 rounded-2xl bg-indigo text-base font-semibold text-white disabled:opacity-50">
            {book.isPending ? 'Booking…' : 'Ask for this trip'}
          </button>
          <span className="text-[13px] text-muted">The desk confirms a van and calls you. No payment is taken in the app.</span>
        </div>
      )}>
      {name && <p className="m-0 text-sm text-muted">For {name}</p>}
      {book.isError && <ErrorCard title="We could not book the trip." body={book.error.message} />}
      {book.isSuccess && <p role="status" className="m-0 rounded-2xl bg-safe p-4 text-[15px]">✓ Asked for {lagos(book.data.pickupAt)}. The desk will confirm a van.</p>}
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 font-display text-xl font-bold">What is the trip for?</legend>
        {(Object.keys(KINDS) as Kind[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={`flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left ${kind === k ? 'bg-ink text-white' : 'bg-white text-ink'}`}>
            <span className="text-[15px] font-semibold">{KINDS[k].label}</span>
            <span className={`text-[13px] ${kind === k ? 'text-soft' : 'text-muted'}`}>{KINDS[k].sub}</span>
          </button>
        ))}
      </fieldset>
      <section className="flex flex-col gap-3 rounded-3xl bg-white p-5 text-[15px]">
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">When, Lagos time
          <input type="datetime-local" min={min} value={at} onChange={(e) => setAt(e.target.value)} className="h-12 rounded-xl border border-mist px-3 text-[15px] text-ink" />
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">From
          <input value={from} maxLength={300} onChange={(e) => setFrom(e.target.value)} className="h-12 rounded-xl border border-mist px-3 text-[15px] text-ink" />
        </label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">To
          <input value={to} maxLength={300} onChange={(e) => setTo(e.target.value)} placeholder="Address, with a landmark" className="h-12 rounded-xl border border-mist px-3 text-[15px] text-ink" />
        </label>
        <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={andBack} onChange={(e) => setAndBack(e.target.checked)} className="h-5 w-5" /> And back the same day</label>
        <label className="flex flex-col gap-1 text-[13px] font-semibold text-muted">Anything the crew should bring
          <input value={needs} maxLength={300} onChange={(e) => setNeeds(e.target.value)} placeholder="Optional, e.g. wheelchair, oxygen" className="h-12 rounded-xl border border-mist px-3 text-[15px] text-ink" />
        </label>
      </section>
      <p className="m-0 text-sm text-muted">Book at least 2 hours ahead. For an emergency, ask for an ambulance instead.</p>
      <h2 className="m-0 font-display text-lg font-bold">Trips booked</h2>
      {trips.isPending && <Loading label="Loading trips" />}
      {trips.isError && <ErrorCard title="We could not load the trips." body={trips.error.message} />}
      {trips.data?.length === 0 && <p className="m-0 text-sm text-muted">None yet.</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">{trips.data?.map((t) => <TripLine key={t.id} t={t} />)}</ul>
    </Screen>
  )
}

export default TripLive
