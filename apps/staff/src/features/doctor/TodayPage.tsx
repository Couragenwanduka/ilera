import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { Avatar, Panel, Pill, Title } from '../../components/ui'
import { btn } from '../../components/styles'
import { patient, VITALS } from '../../lib/demo/data'
import { useNight } from '../../lib/night'
import { dayLabel, NOW } from '../../lib/time'
import DayStrip from './DayStrip'
import { isLive } from '../../lib/config'
import TodayLive from './live/TodayLive'

const UP_NEXT = [
  { at: '11:00', id: 'bola', tag: <Pill tone="alarm">! Penicillin</Pill> },
  { at: '11:30', id: 'ibrahim', tag: <Pill tone="kola">May not come</Pill> },
  { at: '12:00', id: 'aisha', tag: <Pill tone="indigo">Online</Pill> },
]

const WARD = [
  { to: '/admit', title: 'Ngozi Obi, 54', sub: 'Emergency bay 1 · chest pain, ECG changes', action: 'Admit' },
  { to: '/discharge', title: 'Rukayat Sule', sub: 'Ward 2, bed 3 · ready to go home today', action: 'Discharge' },
  { to: '/record-death', title: 'Alhaji Bello Garba, 78', sub: 'Ward 1, bed 6 · died at 04:12, the night nurse called you', action: 'Record the death' },
]

const TodayDemo = () => {
  const confirm = useConfirm()
  const night = useNight()
  const [reminded, setReminded] = useState(false)
  const p = patient('chiamaka')!

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="sub text-sm">{dayLabel()} · <span className="font-mono">{NOW}</span></p>
        <h1 className="font-display text-[30px] font-bold">{night ? 'Good evening' : 'Good morning'}, Dr Okafor.</h1>
      </header>

      <DayStrip nowHour={10.7} />

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel label="With you now">
          <p className="sub text-sm">With you now · Room 3B · since <span className="font-mono">10:31</span></p>
          <div className="flex flex-wrap items-center gap-4">
            <Avatar ini={p.ini} size={56} />
            <div className="flex flex-1 flex-col gap-1">
              <p className="font-display text-2xl font-bold">{p.name}</p>
              <p className="sub text-sm">{p.age} · Female · <span className="font-mono">{p.no}</span> · reads {p.reads}</p>
            </div>
            <Pill tone="safe">No allergies</Pill>
          </div>
          <div className="flex flex-col gap-0.5">
            <p className="sub text-xs font-semibold">Reason</p>
            <p className="text-[15px]">Blood pressure follow-up</p>
          </div>
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {VITALS.map((v) => (
              <div key={v.label} className={`rounded-2xl p-3.5 ${v.warn ? 'bg-[#FCE9DC]' : 'bg-desk'}`}>
                <dt className="sub text-xs font-semibold">{v.label}</dt>
                <dd className="font-mono text-2xl font-medium">{v.value}<span className="text-sm">{v.unit}</span></dd>
                <dd className={`text-xs ${v.warn ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{v.note}</dd>
              </div>
            ))}
          </dl>
          <p className="sub flex items-center gap-2 text-[13px]"><Avatar ini="FA" kind="nurse" size={24} />Vitals by Nurse Funke at 10:24 · last visit 10 Dec, started amlodipine 5 mg</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/patients/chiamaka/note" className={`${btn.primary} flex-1`}>Write note</Link>
            <Link to="/patients/chiamaka" className={`${btn.secondary} flex-1`}>Full record</Link>
            <Link to="/orders?for=chiamaka" className={`${btn.secondary} flex-1`}>Order a test</Link>
          </div>
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel label="Up next">
            <Title>Up next</Title>
            <ul className="flex flex-col">
              {UP_NEXT.map((u) => {
                const q = patient(u.id)!
                return (
                  <li key={u.id}>
                    <Link to={u.id === 'aisha' ? '/online' : `/patients/${u.id}`} className="flex items-center gap-3 border-b border-rule py-2.5 last:border-0">
                      <span className="w-12 font-mono text-sm">{u.at}</span>
                      <span className="flex-1 text-[15px] font-semibold">{q.name}</span>{u.tag}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <div className="grid grid-cols-2 gap-3">
            <Link to="/results" className="panel flex flex-col p-4 hover:ring-2 hover:ring-indigo/30"><span className="font-display text-3xl font-bold text-kola">3</span><span className="sub text-sm">Results to review</span></Link>
            <Link to="/schedule" className="panel flex flex-col p-4 hover:ring-2 hover:ring-indigo/30"><span className="font-display text-3xl font-bold">6</span><span className="sub text-sm">Visits left today</span></Link>
          </div>
          <Panel label="On the ward">
            <Title>On the ward</Title>
            <ul className="flex flex-col">
              {WARD.map((w) => (
                <li key={w.to}>
                  <Link to={w.to} className="flex items-center gap-3 border-b border-rule py-2.5 last:border-0">
                    <span className="flex flex-1 flex-col"><span className="text-[15px] font-semibold">{w.title}</span><span className="sub text-[13px]">{w.sub}</span></span>
                    <span className="text-sm font-semibold text-indigo">{w.action} ›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel label="Nudge" className="bg-[#FCE9DC]">
            <p className="text-[15px] text-[#6B300A]">Ibrahim missed 2 of his last 3 visits.</p>
            <button type="button" onClick={async () => { if (reminded || await confirm({ title: 'Send a reminder?', body: 'The patient gets an SMS in Hausa.', yes: 'Send' })) { setReminded(!reminded) } }} className={reminded ? btn.done : btn.secondary}>
              {reminded ? '✓ Reminder sent by SMS, in Hausa' : 'Remind'}
            </button>
          </Panel>
        </div>
      </div>
    </>
  )
}

const TodayPage = () => (isLive ? <TodayLive /> : <TodayDemo />)

export default TodayPage
