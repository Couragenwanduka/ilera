import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Panel, Pill, Title } from '@/components/ui'
import { lagosTime, lagosWeekday } from '@/lib/format'
import { useCancelTrip, useConfirmTrip, usePlannedTrips, useTripDone } from '../../hooks/use-ambulance'
import type { PlannedTrip, TripStatus, Van } from '../../types'

const TRIP_KIND = { HOME: 'Going home', TRANSFER: 'To another hospital', TEST: 'For dialysis or a test' } as const
const STATUS: Record<TripStatus, string> = { REQUESTED: 'Waiting for a van', CONFIRMED: 'Confirmed', DONE: 'Done', CANCELLED: 'Cancelled' }
const TONE = { REQUESTED: 'kola', CONFIRMED: 'safe', DONE: 'muted', CANCELLED: 'muted' } as const

const TripRow = ({ t, vans }: { t: PlannedTrip; vans: Van[] }) => {
  const confirm = useConfirmTrip()
  const done = useTripDone()
  const cancel = useCancelTrip()
  const [van, setVan] = useState('')
  const [why, setWhy] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const open = t.status === 'REQUESTED' || t.status === 'CONFIRMED'
  const err = confirm.error ?? done.error ?? cancel.error

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex flex-1 flex-col">
          <span className="text-sm font-semibold">{lagosWeekday(t.pickupAt)} {lagosTime(t.pickupAt)} · {t.patient}</span>
          <span className="sub text-xs">{TRIP_KIND[t.kind]} · {t.fromPlace} → {t.toPlace}{t.andBack ? ', and back' : ''}{t.needs ? ` · ${t.needs}` : ''}</span>
          <span className="sub font-mono text-xs">{t.reference}{t.van ? ` · ${t.van}` : ''}{t.cancelReason ? ` · ${t.cancelReason}` : ''}</span>
        </span>
        <Pill tone={TONE[t.status]}>{STATUS[t.status]}</Pill>
      </div>
      {open && (
        <div className="flex flex-wrap gap-2">
          <select aria-label={`Van for ${t.reference}`} className={`${inputCls} w-36`} value={van} onChange={(e) => setVan(e.target.value)}>
            <option value="">{t.van ? `Change van` : 'Pick a van'}</option>
            {vans.filter((v) => v.state !== 'OFF_ROAD').map((v) => <option key={v.id} value={v.id}>{v.callSign}</option>)}
          </select>
          <button type="button" className={btn.small} disabled={!van || confirm.isPending} onClick={() => confirm.mutate({ id: t.id, ambulanceId: van }, { onSuccess: () => setVan('') })}>
            {t.status === 'CONFIRMED' ? 'Change van' : 'Confirm'}
          </button>
          {t.status === 'CONFIRMED' && <button type="button" className={btn.small} disabled={done.isPending} onClick={() => done.mutate(t.id)}>Mark done</button>}
          <button type="button" className={btn.small} onClick={() => setCancelling(!cancelling)}>Cancel trip</button>
        </div>
      )}
      {open && cancelling && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); cancel.mutate({ id: t.id, reason: why.trim() }) }}>
          <input aria-label={`Why ${t.reference} is cancelled`} className={inputCls} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Why, for the family" maxLength={300} />
          <button className={`${btn.small} h-auto whitespace-nowrap`} disabled={!why.trim() || cancel.isPending}>Cancel it</button>
        </form>
      )}
      {err && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{err.message}</p>}
    </li>
  )
}

// Planned trips the patient or family booked in the app. The desk confirms a van; emergencies still come first.
const TripsPanel = ({ vans }: { vans: Van[] }) => {
  const trips = usePlannedTrips()
  return (
    <Panel label="Planned trips">
      <Title>Planned trips</Title>
      {trips.isPending && <Loading label="Loading planned trips" />}
      {trips.isError && <ErrorCard title="We could not load planned trips." body={trips.error.message} />}
      {trips.data?.length === 0 && <p className="sub text-sm">No planned trips this week.</p>}
      <ul className="flex flex-col divide-y divide-rule">{trips.data?.map((t) => <TripRow key={t.id} t={t} vans={vans} />)}</ul>
      <p className="sub text-[13px]">No fee is taken for planned trips yet. If a van is needed for an emergency, phone the family.</p>
    </Panel>
  )
}

export default TripsPanel
