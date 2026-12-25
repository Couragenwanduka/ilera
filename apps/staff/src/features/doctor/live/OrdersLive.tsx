import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Avatar, Choice, PageHead, Panel, Pill, Title } from '../../../components/ui'
import { btn, inputCls } from '../../../components/styles'
import {
  initials, lagosDay, lagosTime, ORDER_STATUS, patientLine, useCancelOrder, useDoctorDay, useLabTests, useOrders,
  usePatientSearch, usePlaceOrder, type PatientSummary,
} from '../../../lib/api'

// Order lab tests for a patient, and follow them until the result is in. Real data.
const OrdersLive = () => {
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const day = useDoctorDay()
  const tests = useLabTests()
  const orders = useOrders()
  const place = usePlaceOrder()
  const cancel = useCancelOrder()

  // Today's patients are one tap away; anyone else is found by name or hospital number.
  const today: PatientSummary[] = [
    ...(day.data?.withYou ? [day.data.withYou.patient] : []),
    ...(day.data?.upNext.map((u) => u.patient) ?? []),
  ].filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i)
  const [who, setWho] = useState<PatientSummary | null>(null)
  const [q, setQ] = useState('')
  const found = usePatientSearch(q)
  const patient = who ?? today.find((p) => p.id === params.get('for')) ?? today[0] ?? null

  const [picked, setPicked] = useState<string[]>([])
  const [urgent, setUrgent] = useState<'ROUTINE' | 'URGENT'>('ROUTINE')
  const [note, setNote] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const toggle = (c: string) => { setSent(null); setPicked((ps) => (ps.includes(c) ? ps.filter((x) => x !== c) : [...ps, c])) }
  const names = (codes: string[]) => codes.map((c) => tests.data?.find((t) => t.code === c)?.name ?? c).join(', ')

  const send = async () => {
    if (!patient || !picked.length) return
    if (!(await confirm({ title: `Send ${picked.length === 1 ? 'this test' : 'these tests'} to the lab?`, body: `${names(picked)} for ${patient.name}. The lab sees ${picked.length === 1 ? 'it' : 'them'} now.`, yes: 'Send' }))) return
    place.mutate({ patientId: patient.id, tests: picked, priority: urgent, note: note.trim() || undefined }, {
      onSuccess: (made) => { setSent(`${names(picked)} sent · ${made.map((m) => m.reference).join(', ')}`); setPicked([]); setNote(''); setUrgent('ROUTINE') },
    })
  }

  return (
    <>
      <PageHead kicker="Tests you asked for" title="Orders" />
      <Panel label="New order">
        <Title>New order</Title>
        {today.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Today's patients">
            {today.map((p) => (
              <button key={p.id} type="button" aria-pressed={patient?.id === p.id} onClick={() => { setWho(p); setPicked([]); setSent(null) }}
                className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold ${patient?.id === p.id ? 'bg-indigo text-white' : 'border border-line bg-white text-ink'}`}>
                {p.name}{p.allergies.length > 0 && <span className={patient?.id === p.id ? '' : 'text-alarm'}>!</span>}
              </button>
            ))}
          </div>
        )}
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Someone else
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or hospital number" autoComplete="off" />
        </label>
        {found.data && q.trim().length >= 2 && (
          <ul className="flex flex-col rounded-xl border border-line bg-white">
            {found.data.length === 0 && <li className="sub px-3.5 py-2.5 text-sm">Nobody matches that.</li>}
            {found.data.map((p) => (
              <li key={p.id}><button type="button" className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-desk"
                onClick={() => { setWho(p); setQ(''); setPicked([]); setSent(null) }}>
                <span className="font-semibold">{p.name}</span><span className="sub font-mono text-xs">{p.hospitalNumber}</span></button></li>
            ))}
          </ul>
        )}

        {patient ? (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3">
              <Avatar ini={initials(patient.name)} size={36} />
              <span className="flex flex-1 flex-col"><span className="font-semibold">{patient.name}</span><span className="sub text-[13px]">{patientLine(patient)} · <span className="font-mono">{patient.hospitalNumber}</span></span></span>
              {patient.allergies.map((a) => <Pill key={a} tone="alarm">! {a}</Pill>)}
            </div>
            <p className="sub text-sm">Tap the tests to add them</p>
            {tests.isPending && <Loading label="Loading tests" />}
            {tests.isError && <ErrorCard title="We could not load the test list." body={tests.error.message} />}
            <div className="flex flex-wrap gap-2">
              {tests.data?.map((t) => {
                const on = picked.includes(t.code)
                return <button key={t.code} type="button" aria-pressed={on} onClick={() => toggle(t.code)} className={`h-10 rounded-xl px-3.5 text-sm font-semibold ${on ? 'bg-indigo text-white' : 'border border-line bg-white text-ink'}`}>{on ? '✓' : '+'} {t.name}</button>
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
              <div className="flex flex-col gap-1.5"><p className="text-sm font-semibold">How soon</p>
                <Choice label="How soon" value={urgent} onChange={setUrgent} options={[{ value: 'ROUTINE', label: 'Routine' }, { value: 'URGENT', label: 'Urgent' }]} /></div>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Note for the lab <span className="sub font-normal">optional</span>
                <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. fasting since last night" /></label>
            </div>
            {place.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{place.error.message} Nothing was sent.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <p className="sub flex-1 text-sm" role="status">{sent ? <span className="font-semibold text-teal">✓ {sent}</span> : picked.length ? `${picked.length} chosen: ${names(picked)}` : 'Nothing chosen yet'}</p>
              <button type="button" className={btn.primary} disabled={!picked.length || place.isPending} onClick={() => { void send() }}>{place.isPending ? 'Sending…' : 'Send to the lab'}</button>
            </div>
          </>
        ) : <p className="sub text-sm">Pick a patient first.</p>}
      </Panel>

      {orders.isPending && <Loading label="Loading your orders" />}
      {orders.isError && <ErrorCard title="We could not load your orders." body={orders.error.message} />}
      {cancel.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{cancel.error.message}</p>}
      {orders.data && (
        <div className="panel overflow-x-auto">
          <p className="px-5 pt-4 text-[15px] font-semibold">Today and yesterday · {orders.data.length}</p>
          {orders.data.length === 0 ? <p className="sub px-5 py-6 text-sm">No orders in the last two days.</p> : (
            <table className="mt-2 w-full min-w-[680px] border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs">{['Patient', 'Test', 'Ordered', 'Progress'].map((h) => <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {orders.data.map((o) => (
                  <tr key={o.id} className="border-t border-rule">
                    <td className="px-5 py-3 font-semibold">{o.patient.name}</td>
                    <td className="px-5 py-3"><span className="flex flex-col">{o.testName}<span className="sub font-mono text-xs">{o.reference}{o.priority === 'URGENT' ? ' · urgent' : ''}</span></span></td>
                    <td className="sub px-5 py-3 font-mono">{lagosDay(o.orderedAt)} {lagosTime(o.orderedAt)}</td>
                    <td className="px-5 py-3">
                      <span className="flex flex-wrap items-center gap-2">
                        {o.status === 'RESULTED' && o.resultId
                          ? <Link to={`/results?open=${o.resultId}`}><Pill tone="kola">{ORDER_STATUS.RESULTED.text} ›</Pill></Link>
                          : <Pill tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].text}</Pill>}
                        {(o.status === 'ORDERED' || o.status === 'COLLECTED') && (
                          <button type="button" className="text-xs font-semibold text-muted hover:text-ink" disabled={cancel.isPending}
                            onClick={async () => { if (await confirm({ title: `Cancel ${o.testName} for ${o.patient.name}?`, body: 'The lab stops work on it.', yes: 'Cancel the test', no: 'Keep it', tone: 'alarm' })) cancel.mutate(o.id) }}>Cancel</button>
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
    </>
  )
}

export default OrdersLive
