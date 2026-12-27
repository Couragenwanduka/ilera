import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Adire, ErrorCard, Loading, naira, useConfirm } from '@ilera/ui'
import Screen from '@/components/screen'
import { dayParts, hhmm } from '@/lib/time'
import { setSession, useSession } from '@/modules/auth'
import { useConsents } from '@/modules/health'
import { useMyDayVisits } from '@/modules/visits'
import { useHome } from '../../hooks/use-home'
import { greeting } from '../../lib/greeting'
import { Tile } from './parts'

// Home, from the hospital system: the next visit (yours or family's), what is new, and
// what is left to pay.
const HomeLive = () => {
  const confirm = useConfirm()
  const me = useSession()!.me
  const qc = useQueryClient()
  const home = useHome()
  const consents = useConsents()
  const toSign = (consents.data ?? []).filter((c) => !c.signedAt)
  const todayVisits = useMyDayVisits().data ?? []
  const signOut = () => { qc.clear(); setSession(null) }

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

      {home.isPending && <Loading label="Loading your home screen" />}
      {home.isError && (
        <ErrorCard title="We could not load your home screen." body={home.error.message}
          action={<button type="button" onClick={() => home.refetch()} className="mt-1 h-11 rounded-xl bg-indigo font-semibold text-white">Try again</button>} />
      )}
      {home.isSuccess && (() => {
        const h = home.data
        const v = h.nextVisit
        const day = v ? dayParts(v.date) : null
        return (
          <>
            {v && day ? (
              <Link to={`/visits/${v.id}`} className="flex items-center gap-4 rounded-3xl bg-white p-5 text-ink no-underline">
                <span className="flex h-16 w-14 flex-none flex-col items-center justify-center rounded-2xl bg-indigo text-white">
                  <span className="text-[11px] uppercase">{day.dow}</span>
                  <span className="font-display text-2xl leading-none font-bold">{day.num}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[13px] text-muted">{v.forMe ? 'Your next visit' : `${v.forName}'s next visit`}</span>
                  <span className="font-display text-lg font-bold">{v.doctor}</span>
                  <span className="text-[13px] text-muted">{v.department} · <span className="font-mono">{hhmm(v.time)}</span>{v.status === 'PENDING' ? ' · waiting to be confirmed' : ''}</span>
                </span>
              </Link>
            ) : (
              <Link to="/book" className="relative overflow-hidden rounded-3xl bg-indigo p-5 text-white no-underline">
                <Adire color="#3846A8" opacity={0.6} />
                <span className="relative block font-display text-xl font-bold">No visits booked</span>
                <span className="relative mt-1 block text-sm text-soft">When you book, your next visit shows here.</span>
              </Link>
            )}

            {todayVisits.map((t) => (
              <Link key={t.appointmentId} to={`/visits/${t.appointmentId}/on-the-way`} className="flex items-center justify-between rounded-3xl bg-mist p-4 text-indigo no-underline">
                <span className="flex flex-col">
                  <span className="text-[15px] font-semibold">Today <span className="font-mono">{hhmm(t.time)}</span> · {t.doctor}</span>
                  <span className="text-[13px]">{t.reply === 'CANT' ? "You said you can't come" : t.reply ? `You said about ${t.minutesAway} min away` : 'Tell the clinic you are on the way'}</span>
                </span>
                <span aria-hidden="true" className="text-xl">›</span>
              </Link>
            ))}

            {toSign.map((c) => (
              <Link key={c.surgeryId} to={`/consents/${c.surgeryId}`} className="flex items-center justify-between rounded-3xl bg-peach p-4 text-ink no-underline">
                <span className="flex flex-col"><span className="text-[15px] font-semibold">Consent for your procedure</span><span className="text-[13px] text-amber-ink">{c.procedure}</span></span>
                <span aria-hidden="true" className="text-xl">›</span>
              </Link>
            ))}

            {h.family.map((f) => (
              <Link key={`${f.memberId}-${f.kind}`} to={f.kind === 'STAY' ? `/family/${f.memberId}/stay` : `/family/${f.memberId}/ambulance`}
                className={`flex items-center justify-between rounded-3xl p-4 no-underline ${f.kind === 'AMBULANCE' ? 'bg-alarm-soft text-alarm' : 'bg-mist text-indigo'}`}>
                <span className="flex flex-col"><span className="text-[15px] font-semibold">{f.name}</span><span className="text-[13px]">{f.text}</span></span>
                <span aria-hidden="true" className="text-xl">›</span>
              </Link>
            ))}

            <div className="grid grid-cols-2 gap-3">
              <Link to="/book" className="col-span-2 flex items-center gap-4 rounded-3xl bg-peach p-4 text-ink no-underline">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-kola text-2xl leading-none text-white" aria-hidden="true">+</span>
                <span className="font-display text-xl font-bold">Book a visit</span>
              </Link>
              <Tile to="/results" label="Results" badge={h.newResults ? `${h.newResults} new` : undefined} icon="M9 3h6M10 3v6L5 19a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-5-10V3" />
              <Tile to="/medicine" label={h.dosesToday ? `Medicine · ${h.dosesTaken} of ${h.dosesToday}` : 'Medicine'}
                badge={h.readyToCollect ? 'Ready' : undefined} icon="M10.5 20.5a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 7zM8.5 8.5l7 7" />
              <Tile to="/family" label="Family" icon="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11a2.5 2.5 0 1 0 0-5M16 14a5 5 0 0 1 5 6" />
              {h.dueKobo === 0 ? (
                <Link to="/bill" className="flex flex-col justify-between rounded-3xl bg-safe p-4 text-safe-ink no-underline">
                  <span className="text-2xl font-bold" aria-hidden="true">✓</span>
                  <span className="text-[15px] font-semibold">Nothing to pay</span>
                </Link>
              ) : (
                <Link to="/bill" className="flex flex-col justify-between rounded-3xl bg-indigo p-4 text-white no-underline">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-lg font-bold" aria-hidden="true">₦</span>
                  <span className="text-[15px] font-semibold">{naira(h.dueKobo / 100)} to pay</span>
                </Link>
              )}
            </div>
          </>
        )
      })()}

      <Link to="/ambulance" className="mt-auto flex h-14 items-center justify-center gap-2 rounded-2xl bg-alarm font-semibold text-white no-underline">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 8v8M8 12h8" /><circle cx="12" cy="12" r="9" /></svg>
        I need an ambulance
      </Link>
    </Screen>
  )
}

export default HomeLive
