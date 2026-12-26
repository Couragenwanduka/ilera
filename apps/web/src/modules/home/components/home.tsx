import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Adire, ErrorCard, Loading, naira, useConfirm } from '@ilera/ui'
import Screen from '../../components/Screen'
import { BILL_DUE, RESULTS } from '../../lib/demo/world'
import { useDemo } from '../../lib/demo/store'
import { lagosToday } from '../../lib/time'
import { setSession, useSession } from '../auth/session'
import { usePatientAppointments } from '../booking/queries'
import VisitCard from '../booking/VisitCard'

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: 'numeric', hour12: false }).format(new Date()))
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const Tile = ({ to, label, badge, icon }: { to: string; label: string; badge?: string; icon: string }) => (
  <Link to={to} className="relative flex min-h-[104px] flex-col justify-between rounded-3xl bg-white p-4 text-ink no-underline">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mist text-indigo">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
    </span>
    <span className="text-[15px] font-semibold">{label}</span>
    {badge && <span className="absolute top-4 right-4 rounded-full bg-kola px-2 py-0.5 text-xs font-semibold text-white">{badge}</span>}
  </Link>
)

const HomePage = () => {
  const confirm = useConfirm()
  const me = useSession()!.me
  const qc = useQueryClient()
  const demo = useDemo()
  const visits = usePatientAppointments(me.id)
  const today = lagosToday()
  const next = (demo.freshAccount ? [] : visits.data ?? [])
    .filter((v) => v.status !== 'CANCELLED' && v.status !== 'COMPLETED' && v.status !== 'MISSED' && v.appointmentDate >= today)
    .sort((a, b) => (a.appointmentDate + a.appointmentTime).localeCompare(b.appointmentDate + b.appointmentTime))[0]
  const newResults = demo.freshAccount ? 0 : RESULTS.filter((r) => r.isNew).length
  const due = BILL_DUE.reduce((t, i) => t + i.full - i.hmo, 0)

  const signOut = () => {
    qc.clear()
    setSession(null)
  }

  return (
    <Screen tabs>
      <header className="flex items-center gap-3 pt-3">
        <Link to="/me" aria-label="Me" className="flex h-11 w-11 items-center justify-center rounded-full bg-peach text-sm font-bold text-amber-ink no-underline">
          {me.firstName[0]}{me.lastName[0]}
        </Link>
        <span className="flex flex-1 flex-col leading-tight">
          <span className="text-[13px] text-muted">{greeting()}</span>
          <span className="font-display text-2xl font-bold tracking-tight">Hi, {me.firstName}</span>
        </span>
        <button type="button" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You\'ll need to sign in again.', yes: 'Sign out' })) { signOut() } }} className="h-10 rounded-xl px-3 text-sm font-semibold text-indigo hover:bg-white">Sign out</button>
      </header>

      {visits.isPending && <Loading label="Loading your visits" />}
      {visits.isError && (
        <ErrorCard title="We could not load your visits." body={visits.error.message}
          action={<button type="button" onClick={() => visits.refetch()} className="mt-1 h-11 rounded-xl bg-indigo font-semibold text-white">Try again</button>} />
      )}
      {visits.isSuccess && (next ? (
        <Link to={`/visits/${next.id}`} className="no-underline"><VisitCard visit={next} /></Link>
      ) : (
        <Link to="/book" className="relative overflow-hidden rounded-3xl bg-indigo p-5 text-white no-underline">
          <Adire color="#3846A8" opacity={0.6} />
          <span className="relative block font-display text-xl font-bold">No visits booked</span>
          <span className="relative mt-1 block text-sm text-soft">When you book, your next visit shows here.</span>
        </Link>
      ))}

      <div className="grid grid-cols-2 gap-3">
        <Link to="/book" className="col-span-2 flex items-center gap-4 rounded-3xl bg-peach p-4 text-ink no-underline">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-kola text-2xl leading-none text-white" aria-hidden="true">+</span>
          <span className="font-display text-xl font-bold">Book a visit</span>
        </Link>
        <Tile to="/results" label="Results" badge={newResults ? `${newResults} new` : undefined} icon="M9 3h6M10 3v6L5 19a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-10V3" />
        <Tile to="/medicine" label="Medicine" icon="M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM8.5 8.5l7 7" />
        <Tile to="/family" label="Family" icon="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11a2.5 2.5 0 1 0 0-5M16 14a5 5 0 0 1 5 6" />
        {demo.paid || demo.freshAccount ? (
          <Link to="/bill" className="flex flex-col justify-between rounded-3xl bg-safe p-4 text-safe-ink no-underline">
            <span className="text-2xl font-bold" aria-hidden="true">✓</span>
            <span className="text-[15px] font-semibold">{demo.freshAccount ? 'Nothing to pay' : 'Bill paid'}</span>
          </Link>
        ) : (
          <Link to="/bill" className="flex flex-col justify-between rounded-3xl bg-indigo p-4 text-white no-underline">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg font-bold" aria-hidden="true">₦</span>
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{naira(due)} to pay</span>
              <span className="text-xs text-soft">ECG test and medicines</span>
            </span>
          </Link>
        )}
      </div>

      <Link to="/ambulance" className="mt-auto flex h-14 items-center justify-center gap-2 rounded-2xl bg-alarm font-semibold text-white no-underline">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 8v8M8 12h8" /><circle cx="12" cy="12" r="9" /></svg>
        I need an ambulance
      </Link>
    </Screen>
  )
}

export default HomePage
