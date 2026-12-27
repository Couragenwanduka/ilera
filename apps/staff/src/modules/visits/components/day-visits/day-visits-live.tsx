import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { useDayVisits, useDoctorList, useMoveVisit, type VisitRow } from '@/modules/admin'

const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())

const Move = ({ r, onDone }: { r: VisitRow; onDone: () => void }) => {
  const doctors = useDoctorList()
  const move = useMoveVisit()
  const same = doctors.data?.filter((d) => d.department.toLowerCase() === r.department.toLowerCase()) ?? []
  const [m, setM] = useState({ doctorId: r.doctorId, date: r.day, time: r.time.slice(0, 5) })
  return (
    <Panel label="Move a booking" className="self-start">
      <Title>Move {r.patient}</Title>
      <p className="sub text-sm">Now {r.time.slice(0, 5)} with {r.doctor}. Only to a doctor in {r.department}.</p>
      <label className="flex flex-col gap-1 text-sm font-semibold">Doctor
        <select className={inputCls} value={m.doctorId} onChange={(e) => setM({ ...m, doctorId: e.target.value })}>{same.map((d) => <option key={d.id} value={d.id}>Dr {d.firstName} {d.lastName}</option>)}</select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">Day<input type="date" min={lagosToday()} className={inputCls} value={m.date} onChange={(e) => setM({ ...m, date: e.target.value })} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Time<input type="time" step={1800} className={inputCls} value={m.time} onChange={(e) => setM({ ...m, time: e.target.value })} /></label>
      </div>
      {move.isError && <Note tone="alarm">{move.error.message}</Note>}
      <div className="flex gap-2">
        <button type="button" className={btn.primary} disabled={move.isPending} onClick={() => move.mutate({ id: r.appointmentId, ...m }, { onSuccess: onDone })}>Move it</button>
        <button type="button" className={btn.secondary} onClick={onDone}>Cancel</button>
      </div>
      <p className="sub text-[13px]">The patient gets a message with the new time.</p>
    </Panel>
  )
}

// Every booking for one day across the hospital, with clashes and time off flagged. No visit reasons.
const VisitsLive = () => {
  const [day, setDay] = useState(lagosToday)
  const visits = useDayVisits(day)
  const [moving, setMoving] = useState<VisitRow | null>(null)
  const rows = visits.data ?? []
  const flagged = rows.filter((r) => r.clash || r.inTimeOff).length

  return (
    <>
      <PageHead kicker={`Every booking across the hospital${flagged ? ` · ${flagged} to fix` : ''}`} title="All visits"
        right={<input type="date" aria-label="Day" className={`${inputCls} h-10 w-auto py-0`} value={day} onChange={(e) => { setDay(e.target.value); setMoving(null) }} />} />
      {visits.isPending && <Loading label="Loading visits" />}
      {visits.isError && <ErrorCard title="We could not load visits." body={visits.error.message} />}
      {visits.data && (
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <Panel label="Visits" className="overflow-hidden p-0!">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Patient', 'Doctor', 'Department', 'Now', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.appointmentId} className={`border-t border-rule ${r.clash || r.inTimeOff ? 'bg-[#FCE9DC]/50' : ''}`}>
                      <td className="px-4 py-3 font-mono">{r.time.slice(0, 5)}</td>
                      <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{r.patient}</span><span className="sub font-mono text-xs font-normal">{r.hospitalNumber}</span></th>
                      <td className="px-4 py-3">{r.doctor}</td>
                      <td className="px-4 py-3">{r.department}</td>
                      <td className="px-4 py-3"><span className="flex flex-wrap gap-1">
                        {r.clash && <Pill tone="alarm">Clash</Pill>}{r.inTimeOff && <Pill tone="kola">Doctor off</Pill>}{r.mayNotCome && <Pill tone="kola">May not come</Pill>}
                        {!r.clash && !r.inTimeOff && !r.mayNotCome && <span className="sub text-[13px]">{(r.visitStatus ?? r.status).toLowerCase().replace('_', ' ')}</span>}
                      </span></td>
                      <td className="px-4 py-3">{(r.status === 'CONFIRMED' || r.status === 'PENDING') && !r.visitStatus && <button type="button" className={btn.small} onClick={() => setMoving(r)}>Move</button>}</td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={6} className="sub px-4 py-8 text-center">No bookings this day.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
          {moving ? <Move key={moving.appointmentId} r={moving} onDone={() => setMoving(null)} /> : (
            <Panel label="About this list" className="self-start"><p className="sub text-sm">Clashes and bookings inside a doctor's time off are shaded. Move them to a doctor in the same clinic. The reason for the visit is never shown here.</p></Panel>
          )}
        </div>
      )}
    </>
  )
}

export default VisitsLive
