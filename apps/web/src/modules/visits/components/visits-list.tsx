import { useState } from 'react'
import { Link } from 'react-router'
import { ErrorCard, Loading } from '@ilera/ui'
import EmptyState from '../../components/EmptyState'
import { EmptyArt, primaryCls } from '../../components/emptyArt'
import Screen from '../../components/Screen'
import Segmented from '../../components/Segmented'
import type { Appointment } from '../../lib/api'
import { useDemo } from '../../lib/demo/store'
import { dayParts, hhmm, lagosToday } from '../../lib/time'
import { useSession } from '../auth/session'
import { drName } from '../booking/names'
import { usePatientAppointments } from '../booking/queries'

const STATUS: Record<Appointment['status'], [string, string]> = {
  PENDING: ['Waiting to confirm', 'bg-amber text-amber-ink'],
  CONFIRMED: ['Confirmed', 'bg-safe text-safe-ink'],
  CANCELLED: ['Cancelled', 'bg-mist text-muted'],
  COMPLETED: ['Done', 'bg-mist text-indigo'],
  MISSED: ['Missed', 'bg-mist text-muted'],
}

const Row = ({ v }: { v: Appointment }) => {
  const d = dayParts(v.appointmentDate)
  const [label, tone] = STATUS[v.status]
  return (
    <li>
      <Link to={`/visits/${v.id}`} className="flex items-center gap-4 rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex w-12 flex-none flex-col items-center rounded-2xl bg-mist py-2 text-indigo">
          <span className="text-xs">{d.dow}</span>
          <span className="font-display text-xl leading-none font-bold">{d.num}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold">{drName(v.doctorName)}</span>
          <span className="truncate text-[13px] text-muted">{v.doctorSpecialization ?? 'Visit'} · <span className="font-mono">{hhmm(v.appointmentTime)}</span></span>
          <span className={`mt-1 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{label}</span>
        </span>
        <span aria-hidden="true" className="text-xl text-muted">›</span>
      </Link>
    </li>
  )
}

const VisitsPage = () => {
  const me = useSession()!.me
  const visits = usePatientAppointments(me.id)
  const { freshAccount } = useDemo()
  const [tab, setTab] = useState<'next' | 'past'>('next')
  const today = lagosToday()
  const all = [...(freshAccount ? [] : visits.data ?? [])].sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime))
  const upcoming = all.filter((v) => v.appointmentDate >= today && v.status !== 'CANCELLED' && v.status !== 'COMPLETED' && v.status !== 'MISSED')
  const past = all.filter((v) => !upcoming.includes(v)).reverse()
  const list = tab === 'next' ? upcoming : past

  return (
    <Screen title="Visits" tabs right={<Link to="/book" className="h-10 rounded-xl bg-indigo px-4 text-sm leading-10 font-semibold text-white no-underline">Book</Link>}>
      {visits.isSuccess && all.length === 0 ? (
        <EmptyState art={EmptyArt.calendar} title="No visits yet" body="When you book a visit, it will show up here.">
          <Link to="/book" className={primaryCls}>Book a visit</Link>
          <Link to="/" className="font-semibold text-indigo">Home</Link>
        </EmptyState>
      ) : <Segmented label="Which visits" value={tab} onChange={setTab} options={[['next', `Coming up${upcoming.length ? ` · ${upcoming.length}` : ''}`], ['past', 'Past and cancelled']]} />}
      {visits.isPending && <Loading label="Loading your visits" />}
      {visits.isError && <ErrorCard title="We could not load your visits." body={visits.error.message} />}
      {visits.isSuccess && all.length > 0 && list.length === 0 && (
        <section className="flex flex-col items-start gap-2 rounded-3xl bg-white p-5">
          <p className="m-0 font-display text-xl font-bold">{tab === 'next' ? 'Nothing booked' : 'No past visits yet'}</p>
          <p className="m-0 text-sm text-muted">{tab === 'next' ? 'Book a visit and it shows here.' : 'Visits you have had or cancelled show here.'}</p>
          {tab === 'next' && <Link to="/book" className="mt-1 font-semibold text-indigo">Book a visit</Link>}
        </section>
      )}
      {list.length > 0 && <ul className="m-0 flex list-none flex-col gap-2 p-0">{list.map((v) => <Row key={v.id} v={v} />)}</ul>}
    </Screen>
  )
}

export default VisitsPage
