import { ErrorCard, Loading } from '@ilera/ui'
import { Link } from 'react-router'
import { PageHead, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { useStaff } from '@/lib/session'
import { shortDate } from '@/lib/format'
import { useOverview } from '@/modules/admin'

const ISSUE_LINK: Record<string, [string, string]> = {
  CLASH: ['/admin/visits', 'Fix'], IN_TIME_OFF: ['/admin/visits', 'Move'], NOT_JOINED: ['/admin/staff', 'Send code'], RESULTS_WAITING: ['/admin/activity', 'Look'],
}
const lagosHourNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))

// The admin's first screen: today's bookings and arrivals, each clinic's load, and what needs a person.
const OverviewLive = () => {
  const staff = useStaff()
  const o = useOverview()
  if (o.isPending) return <Loading label="Loading today" />
  if (o.isError) return <ErrorCard title="We could not load today." body={o.error.message} />
  const d = o.data
  const hours = Object.keys(d.bookedByHour).map(Number).sort((a, b) => a - b)
  const max = Math.max(1, ...Object.values(d.bookedByHour))
  const now = lagosHourNow()
  const stats: Array<[number, string]> = [[d.booked, 'visits booked today'], [d.arrived, 'arrived'], [d.seen, 'seen'], [d.mayNotCome, 'may not come']]

  return (
    <>
      <PageHead kicker={shortDate(d.day)} title={`Hello, ${staff?.short ?? 'there'}.`} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i === 3 && n > 0 ? 'text-[#8A3F0E]' : ''}`}>{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Visits by hour">
            <Title right={<span className="sub text-xs">Booked / arrived</span>}>Visits by hour</Title>
            {hours.length ? (
              <div className="flex h-40 items-end gap-2" role="img" aria-label={hours.map((h) => `${h}:00 ${d.bookedByHour[h]} booked, ${d.arrivedByHour[h] ?? 0} arrived`).join(', ')}>
                {hours.map((h) => (
                  <span key={h} className="flex flex-1 flex-col items-center gap-1">
                    <span className="font-mono text-[11px]">{d.bookedByHour[h]}<span className="sub">/{d.arrivedByHour[h] ?? 0}</span></span>
                    <span className={`w-full rounded-t-md ${h === now ? 'bg-kola' : h > now ? 'bg-accent/25' : 'bg-accent'}`} style={{ height: `${(d.bookedByHour[h] / max) * 110}px` }} />
                    <span className="sub font-mono text-[11px]">{String(h).padStart(2, '0')}</span>
                  </span>
                ))}
              </div>
            ) : <p className="sub text-sm">Nothing booked today.</p>}
          </Panel>
          <Panel label="Clinics today">
            <Title right={<Link to="/admin/departments" className="text-sm font-semibold text-accent">All departments</Link>}>Clinics today</Title>
            <ul className="flex flex-col gap-3">
              {d.clinics.map((c) => (
                <li key={c.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                  <span><span className="font-semibold">{c.name}</span> <span className="sub text-sm">· {c.doctors} {c.doctors === 1 ? 'doctor' : 'doctors'}</span></span>
                  <span className="font-mono text-sm">{c.booked}/{c.capacity}</span>
                  <span className="col-span-2 h-2 overflow-hidden rounded-full bg-mist"><span className={`block h-full rounded-full ${c.capacity && c.booked / c.capacity > 0.85 ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${c.capacity ? Math.min(100, (c.booked / c.capacity) * 100) : 0}%` }} /></span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel label="Needs a person" className="self-start">
          <Title>Needs a person</Title>
          {d.issues.length ? (
            <ul className="flex flex-col gap-2">
              {d.issues.map((i) => {
                const [to, label] = ISSUE_LINK[i.kind] ?? ['/admin/activity', 'Look']
                return (
                  <li key={`${i.kind}-${i.text}`} className="flex items-center gap-3 rounded-2xl bg-desk p-3.5">
                    <span className="flex flex-1 flex-col"><span className="font-semibold">{i.text}</span>{i.day && <span className="sub text-[13px]">{shortDate(i.day)}</span>}</span>
                    <Link to={to} className={btn.small}>{label}</Link>
                  </li>
                )
              })}
            </ul>
          ) : <p className="sub text-sm">Nothing waiting. All clear.</p>}
          {d.staffNotJoined > 0 && <p className="sub text-[13px]">{d.staffNotJoined} staff have not chosen a PIN yet.</p>}
        </Panel>
      </div>
    </>
  )
}

export default OverviewLive
