import { ErrorCard, Loading } from '@ilera/ui'
import { Link } from 'react-router'
import { PageHead, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { lagosTime, minutesSince } from '@/lib/format'
import { useStaff } from '@/lib/session'
import { dayLabel } from '@/lib/time'
import { useShift } from '@/modules/ward'

// The nurse's first screen: who is waiting, who is with a doctor, the wards, the next round and open tasks.
const ShiftLive = () => {
  const staff = useStaff()
  const shift = useShift()
  if (shift.isPending) return <Loading label="Loading your shift" />
  if (shift.isError) return <ErrorCard title="We could not load your shift." body={shift.error.message} />
  const s = shift.data
  const stats = [
    { n: String(s.waitingForVitals), l: 'waiting for vitals', to: '/nurse/vitals', hot: s.waitingForVitals > 0 },
    { n: s.longestWaitMinutes == null ? '—' : `${s.longestWaitMinutes} min`, l: 'longest wait now', to: '/nurse/vitals', hot: (s.longestWaitMinutes ?? 0) >= 15 },
    { n: s.nextRound ?? '—', l: s.nextRound ? `next round · ${s.dosesInNextRound} doses` : 'no rounds left today', to: '/nurse/medicines' },
    { n: String(s.openTasks), l: 'open tasks', to: '/nurse/handover' },
  ]

  return (
    <>
      <PageHead kicker={dayLabel()} title={`Hello, ${staff?.short ?? 'Nurse'}.`} right={<Link to="/nurse/check-in" className={btn.primary}>Check someone in</Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((x) => (
          <Link key={x.l} to={x.to} className="panel flex flex-col p-4 hover:ring-2 hover:ring-teal/30">
            <span className={`font-display text-3xl font-bold ${x.hot ? 'text-kola' : ''}`}>{x.n}</span><span className="sub text-sm">{x.l}</span>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel label="Who is where">
          <Title right={<span className="sub text-xs">Refreshes every 30 seconds</span>}>Who is where</Title>
          <p className="sub text-xs font-semibold">With a doctor</p>
          {s.withDoctor.length ? (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {s.withDoctor.map((w) => (
                <li key={w.visitId} className="flex flex-col rounded-2xl bg-desk p-3.5">
                  <span className="sub text-xs font-semibold">{w.doctor}</span>
                  <span className="text-[15px] font-semibold">{w.patient}</span>
                  <span className="sub text-[13px]">since {lagosTime(w.since)} · {minutesSince(w.since)} min</span>
                </li>
              ))}
            </ul>
          ) : <p className="sub text-sm">Nobody is with a doctor right now.</p>}
          <p className="sub text-xs font-semibold">Wards</p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {s.wards.map((w) => (
              <li key={w.wardId}>
                <Link to="/nurse/ward" className="flex flex-col rounded-2xl bg-teal-soft p-3.5">
                  <span className="text-[15px] font-semibold">{w.name}</span>
                  <span className="text-[13px] text-teal">{w.inUse} of {w.beds} beds in use</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel label="Next tasks">
          <Title right={<Link to="/nurse/handover" className="text-sm font-semibold text-teal">All tasks</Link>}>Next tasks</Title>
          {s.nextTasks.length ? (
            <ol className="flex flex-col">
              {s.nextTasks.map((t) => (
                <li key={t.id} className="flex items-baseline gap-3 border-b border-rule py-2.5 last:border-0">
                  <span className="w-12 flex-none font-mono text-sm">{t.dueAt ? lagosTime(t.dueAt) : '—'}</span>
                  <span className="text-[15px]"><span className="font-semibold">{t.what}</span>{t.patient && <span className="sub"> · {t.patient}</span>}</span>
                </li>
              ))}
            </ol>
          ) : <p className="sub text-sm">No open tasks.</p>}
        </Panel>
      </div>
    </>
  )
}

export default ShiftLive
