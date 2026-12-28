import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosTime, shortDate } from '@/lib/format'
import { useAddTimeOff, useRemoveTimeOff, useWeek } from '../../hooks/use-schedule'
import type { Week } from '../../types'
import Select from '@/components/select'

const ROW = 56
const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
const addDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const hourOf = (hhmm: string) => Number(hhmm.slice(0, 2)) + Number(hhmm.slice(3, 5)) / 60
const lagosHourOf = (iso: string) => hourOf(lagosTime(iso))
const lagosDateOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date(iso))

type Block = { key: string; top: number; len: number; label: string; sub: string; cls: string }
const blocksFor = (w: Week, day: string, start: number): Block[] => [
  ...w.timeOff.filter((t) => t.day === day).map((t) => ({ key: t.id, top: hourOf(t.starts) - start, len: hourOf(t.ends) - hourOf(t.starts), label: `Off · ${t.reason}`, sub: `${t.starts.slice(0, 5)}–${t.ends.slice(0, 5)}`, cls: 'bg-[repeating-linear-gradient(45deg,#ECEEF5,#ECEEF5_6px,#F6F7FB_6px,#F6F7FB_12px)] text-muted' })),
  ...w.surgeries.filter((s) => lagosDateOf(s.startsAt) === day).map((s) => ({ key: s.id, top: lagosHourOf(s.startsAt) - start, len: Math.max(0.5, lagosHourOf(s.endsAt) - lagosHourOf(s.startsAt)), label: `${s.procedure} · ${s.theatre}`, sub: s.patient, cls: 'bg-teal-soft text-teal' })),
  ...w.bookings.filter((b) => b.day === day).map((b) => ({ key: b.id, top: hourOf(b.time) - start, len: 0.5, label: b.patient, sub: b.time.slice(0, 5), cls: b.status === 'COMPLETED' ? 'bg-[#E1E4EF] text-muted' : 'bg-indigo text-white' })),
]

// The doctor's week: booked visits, surgeries and time off, from the API.
const ScheduleLive = () => {
  const confirm = useConfirm()
  const today = lagosToday()
  const [anchor, setAnchor] = useState(today)
  const week = useWeek(anchor)
  const add = useAddTimeOff()
  const remove = useRemoveTimeOff()
  const [off, setOff] = useState<null | { day: string; starts: string; ends: string; reason: string }>(null)

  if (week.isPending) return <Loading label="Loading your week" />
  if (week.isError) return <ErrorCard title="We could not load your week." body={week.error.message} />
  const w = week.data
  const start = Math.floor(hourOf(w.startTime))
  const end = Math.ceil(hourOf(w.endTime))
  const hours = Array.from({ length: end - start }, (_, i) => start + i)
  const days = [0, 1, 2, 3, 4].map((i) => addDays(w.from, i))
  const offs = [...w.timeOff].sort((a, b) => `${a.day}${a.starts}`.localeCompare(`${b.day}${b.starts}`))

  return (
    <>
      <PageHead kicker={`Week of ${shortDate(w.from)}`} title="Schedule"
        right={<>
          <button type="button" className={`${btn.small} h-10`} onClick={() => setAnchor(addDays(w.from, -7))}>← Last week</button>
          {anchor !== today && <button type="button" className={`${btn.small} h-10`} onClick={() => setAnchor(today)}>This week</button>}
          <button type="button" className={`${btn.small} h-10`} onClick={() => setAnchor(addDays(w.from, 7))}>Next week →</button>
          <button type="button" className={`${btn.small} h-10`} aria-expanded={!!off} onClick={() => setOff(off ? null : { day: days.find((d) => d >= today) ?? days[0], starts: '13:00', ends: '15:00', reason: 'Personal' })}>Block time off</button>
        </>} />

      {off && (
        <Panel label="Block time off">
          <Title>Block time off</Title>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">Day<input type="date" className={inputCls} value={off.day} min={today} onChange={(e) => setOff({ ...off, day: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">From<input type="time" step={900} className={inputCls} value={off.starts} onChange={(e) => setOff({ ...off, starts: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">To<input type="time" step={900} className={inputCls} value={off.ends} onChange={(e) => setOff({ ...off, ends: e.target.value })} /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Why
              <Select value={off.reason} onChange={(v) => setOff({ ...off, reason: v })} options={['Personal', 'Study leave', 'Theatre', 'Meeting'].map((x) => ({ value: x, label: x }))} />
            </label>
            <button type="button" className={btn.primary} disabled={add.isPending || off.ends <= off.starts}
              onClick={async () => { if (await confirm({ title: 'Block this time off?', body: 'Patients can no longer book it.', yes: 'Block it' })) add.mutate(off, { onSuccess: () => setOff(null) }) }}>Block it</button>
          </div>
          {add.isError && <Note tone="alarm">{add.error.message}</Note>}
          <p className="sub text-[13px]">Visits already booked in that time stay booked. They show below so the desk can move them.</p>
        </Panel>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <section aria-label="Week" className="panel overflow-x-auto p-4">
          <div className="grid min-w-[640px] gap-x-2" style={{ gridTemplateColumns: `52px repeat(${days.length}, 1fr)` }}>
            <span />
            {days.map((d) => (
              <p key={d} className={`mb-2 rounded-xl px-2 py-1.5 text-sm font-semibold ${d === today ? 'bg-indigo text-white' : ''}`}>{shortDate(d)}</p>
            ))}
            <div className="relative" style={{ height: (end - start) * ROW }}>
              {hours.map((h) => <span key={h} className="sub absolute font-mono text-[11px]" style={{ top: (h - start) * ROW - 6 }}>{String(h).padStart(2, '0')}:00</span>)}
            </div>
            {days.map((d) => (
              <div key={d} className="relative rounded-xl bg-desk/60" style={{ height: (end - start) * ROW }}>
                {blocksFor(w, d, start).filter((b) => b.top >= 0 && b.top < end - start).map((b) => (
                  <div key={b.key} className={`absolute inset-x-1 flex flex-col overflow-hidden rounded-lg px-2 py-1 text-xs font-semibold ${b.cls}`} style={{ top: b.top * ROW + 2, height: Math.max(b.len * ROW - 4, 22) }}>
                    <span className="truncate">{b.label}</span><span className="truncate font-mono text-[10px] font-normal opacity-80">{b.sub}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <Panel label="This week">
            <p className="sub text-sm">This week</p>
            <p><span className="font-display text-4xl font-bold">{w.bookings.length}</span> <span className="sub">visits · {w.surgeries.length} surgeries</span></p>
          </Panel>
          <Panel label="Time off"><Title>Time off</Title>
            {offs.length ? <ul className="flex flex-col gap-2">{offs.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-desk p-3">
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">{shortDate(t.day)} · {t.starts.slice(0, 5)}–{t.ends.slice(0, 5)}</span>
                  <span className="sub text-[13px]">{t.reason}</span>
                  {t.bookingsInside > 0 && <span className="mt-1"><Pill tone="kola">{t.bookingsInside} visit{t.bookingsInside > 1 ? 's' : ''} to move</Pill></span>}
                </span>
                <button type="button" className={btn.small} disabled={remove.isPending}
                  onClick={async () => { if (await confirm({ title: 'Remove this time off?', body: 'Patients can book this time again.', yes: 'Remove' })) remove.mutate(t.id) }}>Remove</button>
              </li>
            ))}</ul> : <p className="sub text-sm">None this week.</p>}
          </Panel>
          <Panel label="Working hours"><Title>Working hours</Title>
            <p className="font-mono text-sm">{w.startTime.slice(0, 5)}–{w.endTime.slice(0, 5)}</p>
            <p className="sub text-[13px]">Ask the clinic admin to change your hours. They check the rota first.</p>
          </Panel>
        </div>
      </div>
    </>
  )
}

export default ScheduleLive
