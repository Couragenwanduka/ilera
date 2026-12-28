import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Choice, PageHead, Panel, Title } from '@/components/ui'
import ReminderList from './reminder-list'
import { DeskPayment } from '@/modules/billing'
import { useStaff } from '@/lib/session'
import { AllergyPills, StatusPill } from '../status-pills'
import { AppCodePanel } from '@/modules/records'
import { useCheckIn, useFrontDesk, useMarkMissed, useWalkIn } from '../../hooks/use-visits'
import type { Priority } from '../../types'

/** "14:05" now in Lagos, to compare with booking times. */
const lagosNow = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())

const HINT: Record<Priority, string> = { ROUTINE: 'Joins the end of the queue.', SOON: 'Goes after the patient being seen now.', FIRST: 'Goes to the top. Tell the doctor now.' }

// The front desk on real data: today's bookings, check-in by name or hospital number, and walk-ins.
const CheckinLive = () => {
  const staff = useStaff()
  const desk = useFrontDesk()
  const checkIn = useCheckIn()
  const missed = useMarkMissed()
  const confirm = useConfirm()
  const now = lagosNow()
  const walkIn = useWalkIn()
  const [find, setFind] = useState('')
  const [walk, setWalk] = useState({ name: '', phone: '', why: '' })
  const [level, setLevel] = useState<Priority>('ROUTINE')
  const [done, setDone] = useState<string | null>(null)
  const [lastWalkIn, setLastWalkIn] = useState<{ id: string; hospitalNumber: string } | null>(null)
  const [billFor, setBillFor] = useState<{ id: string; name: string } | null>(null)
  // On a narrow screen the bill opens below the list, so bring it into view when it opens.
  const showBill = useCallback((el: HTMLDivElement | null) => {
    el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [])

  const q = find.trim().toLowerCase()
  const rows = (desk.data ?? []).filter((r) => !q || r.patient.name.toLowerCase().includes(q) || r.patient.hospitalNumber.toLowerCase().includes(q))

  const add = () => {
    if (!walk.name.trim()) return
    walkIn.mutate({ name: walk.name.trim(), phone: walk.phone.trim() || undefined, reason: walk.why.trim() || undefined, priority: level }, {
      onSuccess: (r) => { setDone(`${r.patient.name} is in the queue · ${r.patient.hospitalNumber}`); setLastWalkIn({ id: r.patient.id, hospitalNumber: r.patient.hospitalNumber }); setWalk({ name: '', phone: '', why: '' }); setLevel('ROUTINE') },
    })
  }

  return (
    <>
      <PageHead kicker={`Front desk · ${staff?.unit ?? ''}`} title="Check-in desk" right={<Link to="/nurse/on-the-way" className={`${btn.small} h-10`}>Who is on the way</Link>} />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Find">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Find a booking
              <input className={inputCls} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Name or hospital number, e.g. PT-00012" autoComplete="off" />
            </label>
            <p className="sub text-sm">No booking? Add them as a walk-in.</p>
          </Panel>
          {desk.isPending && <Loading label="Loading today's bookings" />}
          {desk.isError && <ErrorCard title="We could not load today's bookings." body={desk.error.message}
            action={<button type="button" className={btn.secondary} onClick={() => { void desk.refetch() }}>Try again</button>} />}
          {(checkIn.isError || missed.isError) && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{(checkIn.error ?? missed.error)?.message}</p>}
          {desk.data && (
            <div className="panel overflow-x-auto">
              <p className="px-5 pt-4 text-[15px] font-semibold">Today · {desk.data.length}</p>
              {rows.length === 0 ? <p className="sub px-5 py-6 text-sm">{q ? 'Nobody matches that.' : 'Nobody is booked today yet.'}</p> : (
                <table className="mt-2 w-full min-w-[620px] border-collapse text-sm">
                  <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Patient', 'Doctor', 'Status'].map((h) => <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.visitId ?? r.appointmentId} className="border-t border-rule">
                        <td className="px-5 py-3 font-mono">{r.time ?? 'Walk-in'}</td>
                        <td className="px-5 py-3"><span className="flex flex-col"><span className="font-semibold">{r.patient.name}</span><span className="sub font-mono text-xs">{r.patient.hospitalNumber}</span></span></td>
                        <td className="sub px-5 py-3">{r.doctorName ?? 'Next free'}</td>
                        <td className="px-5 py-3">
                          <span className="flex flex-wrap items-center gap-2">
                            <StatusPill status={r.status} priority={r.priority} arrivedAt={r.arrivedAt} />
                            <AllergyPills allergies={r.patient.allergies} />
                            {(r.status === 'NOT_ARRIVED' || r.status === 'MISSED') && r.appointmentId && (
                              <button type="button" className="text-xs font-semibold text-teal disabled:opacity-50" disabled={checkIn.isPending}
                                onClick={() => checkIn.mutate(r.appointmentId!)}>{r.status === 'MISSED' ? 'Came after all · check in' : 'Check in'}</button>
                            )}
                            {r.status === 'NOT_ARRIVED' && r.appointmentId && r.time && r.time <= now && (
                              <button type="button" className="sub text-xs font-semibold disabled:opacity-50" disabled={missed.isPending}
                                onClick={async () => {
                                  if (await confirm({ title: `${r.patient.name} didn't come?`, body: `Marks the ${r.time} booking as missed. If they turn up later, check them in as usual.`, yes: "Didn't come" })) missed.mutate(r.appointmentId!)
                                }}>Didn't come</button>
                            )}
                            {r.visitId && (
                              <button type="button" className="text-xs font-semibold text-teal" aria-pressed={billFor?.id === r.patient.id}
                                onClick={() => setBillFor({ id: r.patient.id, name: r.patient.name })}>Bill</button>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-5 self-start">
        {billFor && (
          <div key={billFor.id} ref={showBill}>
          <Panel label={`Payment for ${billFor.name}`}>
            <Title right={<button type="button" className="sub text-sm font-semibold" onClick={() => setBillFor(null)}>Close</button>}>{billFor.name}</Title>
            <DeskPayment key={billFor.id} patientId={billFor.id} firstName={billFor.name.split(' ')[0]}
              note={`${billFor.name.split(' ')[0]} is seen either way. Paying is never a reason to wait in the queue.`} />
          </Panel>
          </div>
        )}
        <Panel label="Walk-in">
          <Title>Walk-in</Title>
          <p className="sub text-sm">No booking. Takes about a minute. They get a hospital number now.</p>
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
            <label className="flex flex-col gap-1 text-sm font-semibold">Full name<input className={inputCls} value={walk.name} onChange={(e) => { setWalk({ ...walk, name: e.target.value }); setDone(null) }} autoComplete="off" /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Phone <span className="sub font-normal">if they have one</span><input className={`${inputCls} font-mono`} inputMode="tel" value={walk.phone} onChange={(e) => setWalk({ ...walk, phone: e.target.value })} placeholder="0803 000 0000" autoComplete="off" /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Why they came<input className={inputCls} value={walk.why} onChange={(e) => setWalk({ ...walk, why: e.target.value })} placeholder="e.g. chest tight since morning" /></label>
            <p className="text-sm font-semibold">How soon</p>
            <Choice label="How soon" value={level} onChange={setLevel} options={[{ value: 'ROUTINE', label: 'Routine' }, { value: 'SOON', label: 'Soon' }, { value: 'FIRST', label: 'See first' }]} />
            <p className={`text-[13px] ${level === 'FIRST' ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{HINT[level]}</p>
            <button className={btn.primary} disabled={!walk.name.trim() || walkIn.isPending}>{walkIn.isPending ? 'Adding…' : 'Add to the queue'}</button>
            {walkIn.isError && <p role="alert" className="text-sm text-[#8A3F0E]"><span className="font-bold">! </span>{walkIn.error.message} What you typed is kept.</p>}
            {done && <p role="status" className="text-sm font-semibold text-teal">✓ {done}</p>}
            {lastWalkIn && <AppCodePanel key={lastWalkIn.id} id={lastWalkIn.id} hospitalNumber={lastWalkIn.hospitalNumber} />}
          </form>
        </Panel>
        <ReminderList />
        </div>
      </div>
    </>
  )
}

export default CheckinLive
