import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Choice, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { clock, weekDay } from '@/lib/time'
import { isLive } from '@/lib/config'
import ScheduleLive from './schedule-live'

type Kind = 'clinic' | 'online' | 'ward' | 'break' | 'free' | 'off' | 'done'
type Block = { day: number; h: number; len: number; label: string; kind: Kind }

const START = 8
const END = 17
const BLOCKS: Block[] = [
  { day: 0, h: 8, len: 3, label: 'Clinic · 6 visits', kind: 'done' }, { day: 0, h: 11, len: 2, label: 'Clinic · 8 visits', kind: 'done' }, { day: 0, h: 14, len: 1, label: 'Ward round', kind: 'ward' }, { day: 0, h: 15, len: 2, label: 'Online · 3', kind: 'online' },
  { day: 1, h: 8, len: 4, label: 'Clinic · 9 visits', kind: 'clinic' }, { day: 1, h: 12, len: 1, label: 'Ward round', kind: 'ward' }, { day: 1, h: 13, len: 3, label: 'Clinic · 7 visits', kind: 'clinic' },
  { day: 2, h: 8, len: 1, label: 'Ward round · Ward 2', kind: 'ward' }, { day: 2, h: 9, len: 2, label: 'Clinic · 5 done', kind: 'done' }, { day: 2, h: 11, len: 2, label: 'Clinic · 4 left', kind: 'clinic' }, { day: 2, h: 13, len: 1, label: 'Lunch', kind: 'break' }, { day: 2, h: 14, len: 2, label: 'Online · 2', kind: 'online' },
  { day: 3, h: 8, len: 1, label: 'Team meeting', kind: 'ward' }, { day: 3, h: 9, len: 4, label: 'Clinic · 10 booked', kind: 'clinic' }, { day: 3, h: 13, len: 1, label: 'Free', kind: 'free' }, { day: 3, h: 14, len: 3, label: 'Online · 5', kind: 'online' },
  { day: 4, h: 8, len: 3, label: 'Clinic · 11 booked', kind: 'clinic' }, { day: 4, h: 11, len: 1, label: 'Lunch', kind: 'break' }, { day: 4, h: 12, len: 5, label: 'Off · study leave', kind: 'off' },
]
const STYLE: Record<Kind, string> = {
  clinic: 'bg-indigo text-white', done: 'bg-[#E1E4EF] text-muted', online: 'border-[1.5px] border-dashed border-indigo bg-[#EEF0FB] text-indigo',
  ward: 'bg-teal-soft text-teal', break: 'bg-desk text-muted', free: 'border-[1.5px] border-kola bg-[#FCE9DC] text-[#8A3F0E]', off: 'bg-[repeating-linear-gradient(45deg,#ECEEF5,#ECEEF5_6px,#F6F7FB_6px,#F6F7FB_12px)] text-muted',
}

const ScheduleDemo = () => {
  const confirm = useConfirm()
  const [view, setView] = useState<'week' | 'day'>('week')
  const [blocks, setBlocks] = useState(BLOCKS)
  const [offered, setOffered] = useState(false)
  const [blocking, setBlocking] = useState(false)
  const [off, setOff] = useState({ day: 3, from: 15, to: 17, why: 'Personal' })
  const days = [0, 1, 2, 3, 4].map(weekDay)
  const today = days.findIndex((d) => d.isToday)
  const shown = view === 'week' ? [0, 1, 2, 3, 4] : [today >= 0 ? today : 2]
  const hours = Array.from({ length: END - START }, (_, i) => START + i)

  const blockTime = () => {
    setBlocks((bs) => [...bs.filter((b) => b.day !== off.day || b.h + b.len <= off.from || b.h >= off.to), { day: off.day, h: off.from, len: off.to - off.from, label: `Off · ${off.why.toLowerCase()}`, kind: 'off' }])
    setBlocking(false)
  }
  const offerSlot = () => {
    setOffered(true)
    setBlocks((bs) => bs.map((b) => (b.kind === 'free' ? { ...b, kind: 'clinic', label: 'Clinic · 2 offered' } : b)))
  }

  return (
    <>
      <PageHead kicker={`Week of ${days[0].day} ${days[0].month}`} title="Schedule"
        right={<>
          <Choice label="View" value={view} onChange={setView} options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }]} />
          <button type="button" className={btn.small + ' h-10'} onClick={() => setBlocking(!blocking)} aria-expanded={blocking}>Block time off</button>
        </>} />

      {blocking && (
        <Panel label="Block time off">
          <Title>Block time off</Title>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Day
              <select className={inputCls} value={off.day} onChange={(e) => setOff({ ...off, day: Number(e.target.value) })}>{days.map((d, i) => <option key={i} value={i}>{d.short} {d.day}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">From
              <select className={inputCls} value={off.from} onChange={(e) => setOff({ ...off, from: Number(e.target.value), to: Math.max(off.to, Number(e.target.value) + 1) })}>{hours.map((h) => <option key={h} value={h}>{clock(h)}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">To
              <select className={inputCls} value={off.to} onChange={(e) => setOff({ ...off, to: Number(e.target.value) })}>{hours.map((h) => h + 1).filter((h) => h > off.from).map((h) => <option key={h} value={h}>{clock(h)}</option>)}</select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Why
              <select className={inputCls} value={off.why} onChange={(e) => setOff({ ...off, why: e.target.value })}>{['Personal', 'Study leave', 'Theatre', 'Meeting'].map((w) => <option key={w}>{w}</option>)}</select>
            </label>
            <button type="button" className={btn.primary} onClick={async () => { if (await confirm({ title: 'Block this time off?', body: 'Patients can no longer book it.', yes: 'Block it' })) { blockTime() } }}>Block it</button>
          </div>
          <p className="sub text-[13px]">Patients already booked in that time get a message to pick a new time. Nobody is cancelled without being told.</p>
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <section aria-label="Week" className="panel overflow-x-auto p-4">
          <div className="grid min-w-[640px] gap-x-2" style={{ gridTemplateColumns: `52px repeat(${shown.length}, 1fr)` }}>
            <span />
            {shown.map((d) => (
              <p key={d} className={`mb-2 flex items-baseline gap-1.5 rounded-xl px-2 py-1.5 ${days[d].isToday ? 'bg-indigo text-white' : ''}`}>
                <span className="text-sm">{days[d].short}</span><span className="font-display text-lg font-bold">{days[d].day}</span>
              </p>
            ))}
            <div className="relative" style={{ height: (END - START) * 56 }}>
              {hours.map((h) => <span key={h} className="sub absolute font-mono text-[11px]" style={{ top: (h - START) * 56 - 6 }}>{clock(h)}</span>)}
            </div>
            {shown.map((d) => (
              <div key={d} className="relative rounded-xl bg-desk/60" style={{ height: (END - START) * 56 }}>
                {blocks.filter((b) => b.day === d).map((b) => (
                  <div key={`${b.h}-${b.label}`} className={`absolute inset-x-1 flex flex-col overflow-hidden rounded-lg px-2 py-1 text-xs font-semibold ${STYLE[b.kind]}`} style={{ top: (b.h - START) * 56 + 2, height: b.len * 56 - 4 }}>
                    {b.label}<span className="font-mono text-[10px] font-normal opacity-80">{clock(b.h)}–{clock(b.h + b.len)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <Panel label="This week">
            <p className="sub text-sm">This week</p>
            <p><span className="font-display text-4xl font-bold">56</span> <span className="sub">visits · 10 online</span></p>
          </Panel>
          <Panel label="Working hours">
            <Title>Working hours</Title>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="sub">Mon – Thu</dt><dd className="font-mono">08:00–17:00</dd>
              <dt className="sub">Fri</dt><dd className="font-mono">08:00–12:00</dd>
              <dt className="sub">Online slots</dt><dd>afternoons</dd>
            </dl>
            <p className="sub text-[13px]">Ask the clinic admin to change your hours. They check the rota first.</p>
          </Panel>
          <Panel label="Free slot" className="bg-[#FCE9DC]">
            <p className="font-semibold text-[#6B300A]">{days[3].short} 13:00 is free</p>
            <p className="text-sm text-[#6B300A]">2 patients are waiting for a follow-up slot.</p>
            <button type="button" className={offered ? btn.done : btn.secondary} onClick={async () => { if (await confirm({ title: 'Offer the slot by SMS?', body: 'The first patient to say yes gets it.', yes: 'Offer it' })) { offerSlot() } }} disabled={offered}>{offered ? '✓ Offered by SMS. First to say yes gets it.' : 'Offer the slot'}</button>
          </Panel>
        </div>
      </div>
    </>
  )
}

const SchedulePage = () => (isLive ? <ScheduleLive /> : <ScheduleDemo />)

export default SchedulePage
