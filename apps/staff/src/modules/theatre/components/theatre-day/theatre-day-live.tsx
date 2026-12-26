import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { PageHead, Panel, Pill } from '@/components/ui'
import { btn } from '@/components/styles'
import { useCancelSurgery, useFinishSurgery, useStartSurgery, useTheatreDay, useTickCheck } from '../../hooks/use-theatre'
import { CHECKS } from '../../lib/format'
import type { Surgery } from '../../types'
import { lagosHour, lagosTime } from '@/lib/format'

const START = 8
const END = 18
const pos = (h: number) => `${((Math.min(Math.max(h, START), END) - START) / (END - START)) * 100}%`

const tone = (s: Surgery) => {
  const left = s.checks.filter((c) => !c.done).length
  if (s.status === 'DONE') return { text: 'Done', pill: 'muted' as const, bar: 'bg-[#E1E4EF] text-muted' }
  if (s.status === 'IN_THEATRE') return { text: 'In theatre now', pill: 'safe' as const, bar: 'bg-indigo text-white' }
  if (s.urgency === 'TODAY') return { text: left ? `Emergency · ${6 - left} of 6 checks` : 'Emergency · checks done', pill: 'alarm' as const, bar: 'bg-alarm text-white' }
  return { text: left ? `Waiting · ${6 - left} of 6 checks` : 'Checks done · can start', pill: left ? 'kola' as const : 'safe' as const, bar: 'border-[1.5px] border-indigo bg-white text-indigo' }
}

const Failed = ({ error }: { error: Error | null }) =>
  error ? <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{error.message}</p> : null

// Today's theatre list, and the checks before each surgery. Real data.
const TheatreLive = () => {
  const confirm = useConfirm()
  const day = useTheatreDay()
  const tick = useTickCheck()
  const start = useStartSurgery()
  const finish = useFinishSurgery()
  const cancel = useCancelSurgery()
  const [picked, setPicked] = useState<string | null>(null)

  if (day.isPending) return <Loading label="Loading the theatre list" />
  if (day.isError) return <ErrorCard title="We could not load the theatre list." body={day.error.message} />
  const list = day.data.surgeries
  const s = list.find((x) => x.id === picked) ?? list.find((x) => x.status !== 'DONE') ?? list[0]
  const left = s ? s.checks.filter((c) => !c.done).length : 0
  const pick = (id: string) => { setPicked(id); tick.reset(); start.reset(); finish.reset(); cancel.reset() }

  return (
    <>
      <PageHead kicker={`Today · ${day.data.theatres.length} theatres`} title="Theatre" right={<Link to="/theatre/book" className={btn.primary}>Book a surgery</Link>} />
      <section aria-label="Theatre list" className="panel overflow-x-auto p-5">
        <div className="min-w-[720px]">
          <div className="relative ml-24 h-5 font-mono text-[11px]">
            {[8, 10, 12, 14, 16, 18].map((h) => <span key={h} className="sub absolute -translate-x-1/2" style={{ left: pos(h) }}>{String(h).padStart(2, '0')}</span>)}
          </div>
          {day.data.theatres.map((room) => (
            <div key={room.id} className="flex items-center gap-2 py-1.5">
              <p className="w-22 flex-none text-sm font-semibold">{room.name}</p>
              <div className="relative h-16 flex-1 rounded-xl bg-desk">
                {list.filter((x) => x.theatreId === room.id).map((x) => {
                  const a = lagosHour(x.startsAt), b = lagosHour(x.endsAt)
                  return (
                    <button key={x.id} type="button" aria-pressed={s?.id === x.id} onClick={() => pick(x.id)}
                      className={`absolute top-1 bottom-1 flex flex-col overflow-hidden rounded-lg px-2 text-left text-xs ${tone(x).bar} ${s?.id === x.id ? 'ring-3 ring-kola' : ''}`}
                      style={{ left: pos(a), width: `calc(${((Math.min(b, END) - Math.max(a, START)) / (END - START)) * 100}% - 4px)` }}>
                      <span className="truncate pt-1.5 font-semibold">{x.procedure}</span><span className="truncate opacity-85">{lagosTime(x.startsAt)} · {x.patient.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          {list.length === 0 && <p className="sub mt-2 ml-24 text-sm">Nothing booked today.</p>}
        </div>
      </section>

      {s && (
        <Panel label={s.procedure}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-display text-xl font-bold">{s.procedure}</p>
              <p className="sub text-sm">{s.patient.name} · <span className="font-mono">{s.patient.hospitalNumber}</span> · {s.surgeon} · {s.theatre}, {lagosTime(s.startsAt)} to {lagosTime(s.endsAt)}</p>
            </div>
            <Pill tone={tone(s).pill}>{tone(s).text}</Pill>
          </div>
          {s.patient.allergies.length > 0 && <div className="flex flex-wrap gap-1.5">{s.patient.allergies.map((a) => <Pill key={a} tone="alarm">! Allergic to {a}</Pill>)}</div>}
          <ul className="grid gap-2 sm:grid-cols-2">
            {CHECKS.map(([key, label]) => {
              const c = s.checks.find((x) => x.key === key)!
              return (
                <li key={key}>
                  <button type="button" role="checkbox" aria-checked={c.done} disabled={s.status !== 'BOOKED' || tick.isPending}
                    onClick={() => tick.mutate({ id: s.id, key, done: !c.done })}
                    className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${c.done ? 'bg-safe text-[#1E4D33]' : 'bg-[#FBE4E2] text-[#7A1A14]'}`}>
                    <span aria-hidden="true" className="font-bold">{c.done ? '✓' : '!'}</span>
                    <span className="flex flex-1 flex-col">{label}{c.done && c.doneBy && <span className="text-xs opacity-80">{c.doneBy}{c.doneAt ? ` · ${lagosTime(c.doneAt)}` : ''}</span>}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Failed error={tick.error ?? start.error ?? finish.error ?? cancel.error} />
          <div className="flex flex-wrap items-center gap-2">
            {s.status === 'BOOKED' && (
              <>
                <button type="button" className={btn.small} disabled={cancel.isPending}
                  onClick={async () => { if (await confirm({ title: `Cancel ${s.procedure} for ${s.patient.name}?`, body: 'The theatre time is freed.', yes: 'Cancel surgery', no: 'Keep it', tone: 'alarm' })) cancel.mutate(s.id) }}>Cancel surgery</button>
                <button type="button" className={`${btn.primary} ml-auto`} disabled={left > 0 || start.isPending}
                  onClick={async () => { if (await confirm({ title: 'Start the surgery?', body: 'Every check is ticked. The start time is recorded.', yes: 'Start' })) start.mutate(s.id) }}>
                  {left > 0 ? `${left} ${left === 1 ? 'check' : 'checks'} left` : 'Start surgery'}
                </button>
              </>
            )}
            {s.status === 'IN_THEATRE' && (
              <button type="button" className={`${btn.primary} ml-auto`} disabled={finish.isPending}
                onClick={async () => { if (await confirm({ title: 'Finish the surgery?', body: 'The finish time is recorded.', yes: 'Finish' })) finish.mutate(s.id) }}>
                Finish · started {s.startedAt ? lagosTime(s.startedAt) : ''}
              </button>
            )}
            {s.status === 'DONE' && <p className="sub text-sm">Finished {s.finishedAt ? lagosTime(s.finishedAt) : ''}.</p>}
          </div>
          <p className="sub text-[13px]">No surgery starts until every check is green. Emergencies skip the money, never the safety checks.</p>
        </Panel>
      )}
    </>
  )
}

export default TheatreLive
