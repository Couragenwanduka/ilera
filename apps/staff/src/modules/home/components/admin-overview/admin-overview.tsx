import { useState } from 'react'
import { Link } from 'react-router'
import { PageHead, Panel, Title } from '@/components/ui'
import { dayLabel } from '@/lib/time'
import { isLive } from '@/lib/config'
import OverviewLive from './admin-overview-live'

const STATS: Array<[string, string]> = [['214', 'visits booked today'], ['38', 'online visits'], ['47 / 61', 'staff on duty'], ['12', 'may not come, reminders sent']]
const HOURS: Array<[string, number]> = [['08', 22], ['09', 34], ['10', 41], ['11', 38], ['12', 20], ['13', 18], ['14', 26], ['15', 15]]
const NOW_HOUR = '11'
const DEPTS: Array<[string, string, number, number]> = [['Heart', 'Dr Okafor + 2', 46, 60], ['General', '4 doctors', 72, 80], ['Children', '3 doctors', 38, 50], ["Women's health", '2 doctors', 31, 45], ['Eye', '1 doctor · full', 27, 30]]
const ISSUES = [
  { id: 'clash', h: 'Booking clash', t: 'Dr Eze has 2 patients at 11:00', btn: 'Fix', to: '/admin/visits' },
  { id: 'off', h: 'Doctor off, still booked', t: 'Dr Bello is off until 14:00. 3 visits at 13:00.', btn: 'Move', to: '/admin/visits' },
  { id: 'night', h: 'Night shift short', t: 'Ward 2 needs 1 more nurse tonight', btn: 'Find cover', to: '/admin/staff' },
  { id: 'record', h: 'Record opened, no visit', t: 'A record was opened without a visit', btn: 'Review', to: '/admin/activity' },
]

const OverviewDemo = () => {
  const [hover, setHover] = useState<string | null>(null)
  return (
    <>
      <PageHead kicker={<>{dayLabel()} · <span className="font-mono">11:05</span></>} title="Good morning, Toyin." />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i === 3 ? 'text-[#8A3F0E]' : ''}`}>{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Visits by hour">
            <Title right={<span className="sub text-xs">Orange is now. Pale is still to come.</span>}>Visits by hour</Title>
            <div className="flex h-40 items-end gap-2" role="img" aria-label={HOURS.map(([h, n]) => `${h}:00 ${n} visits`).join(', ')}>
              {HOURS.map(([h, n]) => (
                <span key={h} className="flex flex-1 flex-col items-center gap-1" onMouseEnter={() => setHover(h)} onMouseLeave={() => setHover(null)}>
                  <span className={`font-mono text-[11px] ${hover === h || h === NOW_HOUR ? 'font-semibold' : 'text-muted'}`}>{n}</span>
                  <span className={`w-full rounded-t-md ${h === NOW_HOUR ? 'bg-kola' : h > NOW_HOUR ? 'bg-accent/25' : 'bg-accent'}`} style={{ height: `${n * 2.6}px` }} />
                  <span className="sub font-mono text-[11px]">{h}</span>
                </span>
              ))}
            </div>
          </Panel>
          <Panel label="Departments today">
            <Title right={<Link to="/admin/departments" className="text-sm font-semibold text-accent">All departments</Link>}>Departments today</Title>
            <ul className="flex flex-col gap-3">
              {DEPTS.map(([d, who, n, cap]) => (
                <li key={d} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1">
                  <span><span className="font-semibold">{d}</span> <span className="sub text-sm">· {who}</span></span>
                  <span className="font-mono text-sm">{n}/{cap}</span>
                  <span className="col-span-2 h-2 overflow-hidden rounded-full bg-mist"><span className={`block h-full rounded-full ${n / cap > 0.85 ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(n / cap) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel label="Needs a human" className="self-start">
          <Title>Needs a human · {ISSUES.length}</Title>
          <p className="sub text-sm">Everything else is running on its own.</p>
          <ul className="flex flex-col gap-2">
            {ISSUES.map((x) => (
              <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-[#FCE9DC] p-3.5">
                <span aria-hidden="true" className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-kola font-bold text-[#12142B]">!</span>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{x.h}</span><span className="text-[13px] text-[#6B300A]">{x.t}</span></span>
                <Link to={x.to} className="h-9 rounded-xl bg-white px-3 text-sm leading-9 font-semibold text-ink">{x.btn}</Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  )
}

const OverviewPage = () => (isLive ? <OverviewLive /> : <OverviewDemo />)

export default OverviewPage
