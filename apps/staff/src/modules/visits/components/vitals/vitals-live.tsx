import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Avatar, Note, PageHead, Panel, Pill } from '@/components/ui'
import { News2Card, News2Pill, News2SentNote } from '../news2'
import { FIELDS, num, type VitalKey } from '../../lib/vital-fields'
import { StatusPill } from '../status-pills'
import { useQueue, useRecordVitals, useVisit } from '../../hooks/use-visits'
import type { Consciousness, NewReading, Reading, VisitDetail } from '../../types'
import { initials, lagosTime, minutesSince } from '@/lib/format'
import { patientLine } from '@/modules/records'

const ALERTNESS: [Consciousness, string][] = [
  ['ALERT', 'Alert'],
  ['NEW_CONFUSION', 'New confusion'],
  ['VOICE', 'Responds to voice'],
  ['PAIN', 'Responds to pain'],
  ['UNRESPONSIVE', 'Unresponsive'],
]

const blank = (): Record<VitalKey, string> => ({ bp: '', pulse: '', temp: '', ox: '', breath: '', weight: '' })

/** Start from the last reading for this visit, so a draft carries on where it stopped. */
const fromReading = (r: Reading | null): Record<VitalKey, string> => {
  const v = blank()
  if (!r) return v
  if (r.systolic && r.diastolic) v.bp = `${r.systolic}/${r.diastolic}`
  if (r.pulse != null) v.pulse = String(r.pulse)
  if (r.temperature != null) v.temp = String(r.temperature)
  if (r.spo2 != null) v.ox = String(r.spo2)
  if (r.respRate != null) v.breath = String(r.respRate)
  if (r.weightKg != null) v.weight = String(r.weightKg)
  return v
}

/** Turns the typed values into a reading, or says which one is not a number. */
const toReading = (v: Record<VitalKey, string>, extra: Pick<NewReading, 'onOxygen' | 'consciousness'>, note: string, send: boolean): NewReading | string => {
  const r: NewReading = { send, note: note.trim() || undefined, ...extra }
  if (v.bp.trim()) {
    const m = v.bp.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/)
    if (!m) return 'Write blood pressure as two numbers, like 122/78.'
    r.systolic = Number(m[1]); r.diastolic = Number(m[2])
  }
  const n = (s: string, label: string, whole: boolean) => {
    if (!s.trim()) return undefined
    const x = num(s.trim())
    if (Number.isNaN(x) || (whole && !Number.isInteger(x))) throw new Error(`${label} should be ${whole ? 'a whole number' : 'a number'}.`)
    return x
  }
  try {
    r.pulse = n(v.pulse, 'Pulse', true)
    r.temperature = n(v.temp, 'Temperature', false)
    r.spo2 = n(v.ox, 'Oxygen', true)
    r.respRate = n(v.breath, 'Breathing', true)
    r.weightKg = n(v.weight, 'Weight', false)
  } catch (e) {
    return (e as Error).message
  }
  return r
}

const VitalsForm = ({ visit }: { visit: VisitDetail }) => {
  const confirm = useConfirm()
  const record = useRecordVitals()
  const [vals, setVals] = useState(() => fromReading(visit.vitals))
  const [shown, setShown] = useState<Record<string, boolean>>(() => Object.fromEntries(FIELDS.map((f) => [f.key, true])))
  const [note, setNote] = useState(visit.vitals?.note ?? '')
  const [onOxygen, setOnOxygen] = useState<boolean | undefined>(visit.vitals?.onOxygen ?? undefined)
  const [alertness, setAlertness] = useState<Consciousness | undefined>(visit.vitals?.consciousness ?? undefined)
  const [problem, setProblem] = useState<string | null>(null)
  const [result, setResult] = useState<'saved' | 'sent' | null>(visit.vitals?.sent ? 'sent' : null)
  const p = visit.patient
  const doctor = visit.doctorName ?? 'the doctor'

  const save = async (send: boolean) => {
    const reading = toReading(vals, { onOxygen, consciousness: alertness }, note, send)
    if (typeof reading === 'string') { setProblem(reading); return }
    if (send && !(await confirm({ title: `Send these readings to ${doctor}?`, body: 'They see them straight away.', yes: 'Send' }))) return
    setProblem(null)
    record.mutate({ id: visit.id, reading }, {
      onSuccess: () => { setResult(send ? 'sent' : 'saved'); setShown(Object.fromEntries(FIELDS.map((f) => [f.key, true]))) },
    })
  }

  return (
    <Panel label={p.name}>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar ini={initials(p.name)} size={48} />
        <span className="flex flex-1 flex-col"><span className="font-display text-xl font-bold">{p.name}</span>
          <span className="sub text-sm">{patientLine(p)} · <span className="font-mono">{p.hospitalNumber}</span> · {visit.kind === 'WALK_IN' ? 'walk-in' : `for ${doctor} at ${visit.appointmentTime}`}</span></span>
        <StatusPill status={visit.status} priority={visit.priority} arrivedAt={visit.arrivedAt} />
      </div>
      {visit.reason && <p className="text-[15px]"><span className="sub text-xs font-semibold">Came for · </span>{visit.reason}</p>}
      {p.allergies.length > 0
        ? <Note tone="alarm"><span className="font-bold">!</span> Allergic to {p.allergies.join(', ').toLowerCase()} · check before any medicine</Note>
        : <p className="sub text-sm">No allergies on record. Ask, and tell the doctor if there are any.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((f) => {
          const res = shown[f.key] ? f.check(vals[f.key]) : null
          return (
            <label key={f.key} className={`flex flex-col gap-1 rounded-2xl p-3.5 ${res && !res[1] ? 'bg-[#FCE9DC]' : 'bg-desk'}`}>
              <span className="flex justify-between text-[13px] font-semibold">{f.label}{res && <span className={res[1] ? 'text-[#1E6B43]' : 'text-[#8A3F0E]'}>{res[0]}</span>}</span>
              <span className="flex items-baseline gap-2">
                <input className={`${inputCls} font-mono text-lg`} inputMode="decimal" value={vals[f.key]} placeholder={f.key === 'bp' ? '120/80' : 'Add it'}
                  onChange={(e) => { setVals({ ...vals, [f.key]: e.target.value }); setShown({ ...shown, [f.key]: false }); setResult(null) }}
                  onBlur={() => setShown({ ...shown, [f.key]: true })} />
                <span className="sub text-xs whitespace-nowrap">{f.unit}</span>
              </span>
            </label>
          )
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5">
          <legend className="float-left mb-1 text-[13px] font-semibold">Breathing air or oxygen?</legend>
          <span className="flex gap-2">
            {([[false, 'Air'], [true, 'On oxygen']] as const).map(([v, label]) => (
              <button key={label} type="button" aria-pressed={onOxygen === v} onClick={() => { setOnOxygen(v); setResult(null) }}
                className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${onOxygen === v ? 'bg-teal text-white' : 'bg-white'}`}>{label}</button>
            ))}
          </span>
        </fieldset>
        <label className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5 text-[13px] font-semibold">Alertness
          <select className={inputCls} value={alertness ?? ''} onChange={(e) => { setAlertness((e.target.value || undefined) as Consciousness | undefined); setResult(null) }}>
            <option value="">Choose</option>
            {ALERTNESS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
          </select>
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Note for the doctor <span className="sub font-normal">short, what you saw</span>
        <textarea rows={3} className={inputCls} value={note} onChange={(e) => { setNote(e.target.value); setResult(null) }} />
      </label>
      {(problem || record.isError) && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{problem ?? record.error?.message} Nothing was sent; what you typed is kept.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${btn.secondary} flex-1`} disabled={record.isPending} onClick={() => { void save(false) }}>{result === 'saved' ? '✓ Saved' : 'Save, finish later'}</button>
        <button type="button" className={`${result === 'sent' ? btn.done : btn.primary} flex-[1.5]`} disabled={record.isPending} onClick={() => { void save(true) }}>
          {record.isPending ? 'Saving…' : result === 'sent' ? `✓ Sent · ${doctor} can see it` : `Send to ${doctor}`}
        </button>
      </div>
      {visit.vitals && <News2Card reading={visit.vitals} />}
      {result === 'sent' && visit.vitals && <News2SentNote news2={visit.vitals.news2} doctor={doctor} />}
      {visit.vitals && <p className="sub text-[13px]">Last reading {lagosTime(visit.vitals.recordedAt)}{visit.vitals.recordedBy ? ` by ${visit.vitals.recordedBy}` : ''}{visit.vitals.sent ? '' : ' · draft'}</p>}
    </Panel>
  )
}

// Vitals before the doctor, on real data. Values are checked when the nurse leaves a field.
const VitalsLive = () => {
  const queue = useQueue()
  const [picked, setPicked] = useState<string | null>(null)
  const items = queue.data ?? []
  // Without a pick, take the first patient still waiting for vitals.
  const selected = picked ?? items.find((q) => !q.hasVitals && q.status === 'WAITING')?.visitId ?? items[0]?.visitId ?? null
  const visit = useVisit(selected)

  return (
    <>
      <PageHead kicker="Before they see the doctor" title="Vitals and triage" />
      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-3">
          <p className="sub text-sm font-semibold">Queue · {items.length}</p>
          {queue.isPending && <Loading label="Loading the queue" />}
          {queue.isError && <ErrorCard title="We could not load the queue." body={queue.error.message} />}
          {queue.data && items.length === 0 && <p className="panel sub p-4 text-sm">Nobody is waiting. Check-ins from the front desk show up here.</p>}
          <ol className="flex flex-col gap-2">
            {items.map((q) => (
              <li key={q.visitId}>
                <button type="button" onClick={() => setPicked(q.visitId)} aria-current={q.visitId === selected}
                  className={`panel flex w-full flex-col gap-1 p-3.5 text-left ${q.visitId === selected ? 'ring-2 ring-teal' : ''}`}>
                  <span className="flex items-center justify-between gap-2"><span className="flex flex-wrap items-center gap-1.5 font-semibold">{q.patient.name}<News2Pill news2={q.news2} /></span>
                    {q.hasVitals && q.status !== 'WAITING' ? <Pill tone="safe">Vitals done</Pill> : <StatusPill status={q.status} priority={q.priority} arrivedAt={q.arrivedAt} />}</span>
                  <span className="sub text-[13px]"><span className="font-mono">{lagosTime(q.arrivedAt)}</span> · {q.appointmentTime ? `For ${q.doctorName} at ${q.appointmentTime}` : `Walk-in${q.reason ? ` · ${q.reason}` : ''}`} · {minutesSince(q.arrivedAt)} min</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="sub text-[13px]">Walk-ins marked "See first" go to the top.</p>
        </div>
        {visit.isPending && selected && <Loading label="Loading the patient" />}
        {visit.isError && <ErrorCard title="We could not open this patient." body={visit.error.message} />}
        {visit.data && <VitalsForm key={visit.data.id} visit={visit.data} />}
      </div>
    </>
  )
}

export default VitalsLive
