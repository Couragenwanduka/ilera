import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Check, Note, Panel } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { useRecordDose, useRound } from '../../hooks/use-ward'
import { useWardPick } from '../../hooks/use-ward-pick'
import type { DoseStatus, RoundDose } from '../../types'
import WardSelect from '../ward-select'
import PrnPanel from './prn-panel'
import Select from '@/components/select'

const RIGHTS = ['Right person', 'Right medicine', 'Right dose', 'Right time', 'Right way']
const DONE: Record<DoseStatus, string> = { GIVEN: 'Given', HELD: 'Held', REFUSED: 'Refused' }

const DoseRow = ({ d }: { d: RoundDose }) => {
  const record = useRecordDose()
  const [band, setBand] = useState(false)
  const [notGiven, setNotGiven] = useState<null | { status: 'HELD' | 'REFUSED'; reason: string }>(null)
  if (d.status) return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3.5">
      <span className="flex flex-1 flex-col"><span className="font-semibold">{d.medicine} <span className="sub font-normal">· {d.dose} · {d.route}</span></span>{d.reason && <span className="sub text-sm">{d.reason}</span>}</span>
      <span className={`rounded-xl px-3 py-2 text-sm font-semibold ${d.status === 'GIVEN' ? 'bg-safe text-[#1E6B43]' : 'bg-[#FCE9DC] text-[#8A3F0E]'}`}>✓ {DONE[d.status]}{d.doneAt ? ` · ${lagosTime(d.doneAt)}` : ''}{d.doneBy ? ` · ${d.doneBy}` : ''}</span>
    </li>
  )
  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-desk p-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex flex-1 flex-col">
          <span className="font-semibold">{d.medicine}{d.why && <span className="sub font-normal"> · {d.why}</span>}</span>
          <span className="text-sm"><span className="font-mono">{d.dose}</span> · {d.route}</span>
        </span>
        {!notGiven && <button type="button" className={btn.small} onClick={() => setNotGiven({ status: 'HELD', reason: '' })}>Not given</button>}
      </div>
      {d.checkFirst && <Note tone="kola"><span className="font-bold">! </span>{d.checkFirst}</Note>}
      {notGiven ? (
        <div className="flex flex-wrap items-end gap-2">
          <Select aria-label="What happened" className="max-w-[150px]" value={notGiven.status} onChange={(v) => setNotGiven({ ...notGiven, status: v as 'HELD' | 'REFUSED' })}
            options={[{ value: 'HELD', label: 'Held' }, { value: 'REFUSED', label: 'Refused' }]} />
          <input aria-label="Why" placeholder="Why" className={`${inputCls} flex-1`} value={notGiven.reason} onChange={(e) => setNotGiven({ ...notGiven, reason: e.target.value })} />
          <button type="button" className={btn.small} disabled={!notGiven.reason.trim() || record.isPending} onClick={() => record.mutate({ orderId: d.orderId, time: d.time, status: notGiven.status, reason: notGiven.reason.trim(), bandChecked: false })}>Save</button>
          <button type="button" className={btn.small} onClick={() => setNotGiven(null)}>Cancel</button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Check on={band} onChange={setBand} label="Wristband checked" />
          <button type="button" disabled={!band || record.isPending} onClick={() => record.mutate({ orderId: d.orderId, time: d.time, status: 'GIVEN', bandChecked: true })}
            className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-white disabled:bg-mist disabled:text-muted">Given</button>
        </div>
      )}
      {record.isError && <p role="alert" className="text-sm text-alarm">! {record.error.message}</p>}
    </li>
  )
}

// Today's doses for one ward at one round time. Each dose is recorded once.
const MedicineRoundLive = () => {
  const { wards, id, setId } = useWardPick()
  const [time, setTime] = useState<string | null>(null)
  const round = useRound(id, time)
  if (wards.isPending) return <Loading label="Loading wards" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  const r = round.data

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1"><p className="sub text-sm">{r?.time ? `${r.time} round` : 'Medicine round'}</p><h1 className="font-display text-[30px] font-bold">Medicine round</h1></div>
        <div className="flex flex-wrap items-center gap-2">
          <WardSelect wards={wards.data} id={id} onChange={(w) => { setId(w); setTime(null) }} />
          {r && r.times.length > 0 && (
            <div role="tablist" aria-label="Rounds today" className="flex gap-1.5">
              {r.times.map((t) => <button key={t} type="button" role="tab" aria-selected={t === r.time} onClick={() => setTime(t)} className={`rounded-full px-3 py-1 font-mono text-sm ${t === r.time ? 'bg-accent text-white' : 'chip'}`}>{t}</button>)}
            </div>
          )}
        </div>
      </header>
      {round.isPending && <Loading label="Loading the round" />}
      {round.isError && <ErrorCard title="We could not load the round." body={round.error.message} />}
      {r && (
        <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
          <div className="flex flex-col gap-4">
            {r.patients.length ? <p className="text-[15px] font-semibold" role="status">{r.done} of {r.due} recorded</p> : <p className="sub">No fixed-time ward medicines today.</p>}
            {r.patients.filter((p) => p.doses.length).map((p) => (
              <Panel key={p.admissionId} label={`${p.bed ?? ''}, ${p.patient.name}`}>
                <p className="flex flex-wrap items-baseline gap-2">
                  <span className="sub text-sm font-semibold">{p.bed}</span><span className="text-lg font-semibold">{p.patient.name}</span>
                  <span className={`text-sm ${p.patient.allergies.length ? 'font-semibold text-alarm' : 'sub'}`}>· {p.patient.allergies.length ? `! allergic to ${p.patient.allergies.join(', ')}` : 'no allergies recorded'}</span>
                </p>
                <ul className="flex flex-col gap-2">{p.doses.map((d) => <DoseRow key={`${d.orderId}-${d.time}`} d={d} />)}</ul>
              </Panel>
            ))}
            <PrnPanel wardId={id} />
          </div>
          <Panel label="Before every dose" className="self-start">
            <p className="text-[15px] font-semibold">Before every dose</p>
            <p className="sub text-sm">Check the wristband first</p>
            <ul className="flex flex-col gap-1.5">{RIGHTS.map((x) => <li key={x} className="flex items-center gap-2 text-[15px]"><span aria-hidden="true" className="text-teal">✓</span>{x}</li>)}</ul>
            <p className="sub text-[13px]">A dose can't be marked given until the band is checked. Held or refused needs a reason.</p>
          </Panel>
        </div>
      )}
    </>
  )
}

export default MedicineRoundLive
