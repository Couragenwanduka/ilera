import { ErrorCard, Loading } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { Avatar, Panel, Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { initials, lagosDay, lagosTime } from '@/lib/format'
import { useAddAllergy, useRecord } from '../../hooks/use-records'
import { patientLine } from '../../lib/format'
import type { PatientRecord } from '../../types'
import AppCodePanel from '../app-code'

const TABS = ['Overview', 'Visits', 'Results', 'Medicines', 'Stays'] as const
type Tab = (typeof TABS)[number]

const AddAllergy = ({ id }: { id: string }) => {
  const add = useAddAllergy()
  const [f, setF] = useState<{ substance: string; reaction: string } | null>(null)
  if (!f) return <button type="button" className={btn.small} onClick={() => setF({ substance: '', reaction: '' })}>+ Add an allergy</button>
  const submit = (e: FormEvent) => { e.preventDefault(); add.mutate({ id, ...f }, { onSuccess: () => setF(null) }) }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 rounded-xl bg-desk p-3">
      <label className="flex flex-col gap-1 text-sm font-semibold">Allergic to<input className={inputCls} value={f.substance} onChange={(e) => setF({ ...f, substance: e.target.value })} required maxLength={120} /></label>
      <label className="flex flex-col gap-1 text-sm font-semibold">What happens (optional)<input className={inputCls} value={f.reaction} onChange={(e) => setF({ ...f, reaction: e.target.value })} maxLength={255} /></label>
      {add.isError && <p role="alert" className="text-sm text-alarm">! {add.error.message}</p>}
      <div className="flex gap-2"><button type="submit" className={btn.small} disabled={add.isPending}>Save allergy</button><button type="button" className={btn.small} onClick={() => setF(null)}>Cancel</button></div>
    </form>
  )
}

const Vitals = ({ v }: { v: PatientRecord['vitals'] }) => {
  const [last, prev] = v
  if (!last) return <Panel label="Vitals"><p className="sub text-sm">No readings yet.</p></Panel>
  const tiles: Array<[string, string, string]> = [
    ['Blood pressure', last.systolic != null ? `${last.systolic}/${last.diastolic ?? '–'}` : '–', prev?.systolic != null && last.systolic != null ? (last.systolic > prev.systolic ? `↑ Up from ${prev.systolic}` : last.systolic < prev.systolic ? `↓ Down from ${prev.systolic}` : 'Same as before') : 'First reading'],
    ['Pulse', last.pulse != null ? String(last.pulse) : '–', prev?.pulse != null ? `Was ${prev.pulse}` : ''],
    ['NEWS2', last.news2 != null ? String(last.news2) : '–', `${lagosDay(last.at)} · ${lagosTime(last.at)}`],
  ]
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {tiles.map(([l, n, s]) => <div key={l} className="panel p-4"><p className="sub text-xs font-semibold">{l}</p><p className="font-mono text-2xl">{n}</p><p className="sub text-xs">{s}</p></div>)}
    </div>
  )
}

// The whole record from the API. Contact details stay hidden; next of kin is masked.
const RecordLive = () => {
  const { id } = useParams()
  const rec = useRecord(id)
  const [tab, setTab] = useState<Tab>('Overview')
  if (rec.isPending) return <Loading label="Loading the record" />
  if (rec.isError) return <ErrorCard title="We could not load this record." body={rec.error.message} />
  const r = rec.data
  const p = r.patient
  const onWard = r.stays.find((s) => s.status === 'ADMITTED')

  const visits = (
    <Panel label="Visit history"><Title>Visit history</Title>
      {r.visits.length ? (
        <ol className="flex flex-col gap-3">{r.visits.map((v) => (
          <li key={v.id} className="flex flex-col border-l-2 border-mist pl-3">
            <span className="text-sm"><span className="font-semibold">{lagosDay(v.arrivedAt)}</span> <span className="sub">· {[v.doctor, v.department].filter(Boolean).join(' · ')}</span></span>
            <span className="text-[15px]">{v.diagnosis ?? v.reason ?? 'Visit'}</span>
            {v.notes && <span className="sub text-[13px] whitespace-pre-line">{v.notes}</span>}
          </li>
        ))}</ol>
      ) : <p className="sub text-sm">No visits yet.</p>}
    </Panel>
  )
  const medicines = (
    <Panel label="Medicines"><Title>Medicines</Title>
      {r.medicines.length ? <ul className="flex flex-col gap-2">{r.medicines.map((m) => (
        <li key={`${m.reference}-${m.name}`} className="flex flex-col rounded-xl bg-desk p-3">
          <span className="font-semibold">{[m.name, m.strength].filter(Boolean).join(' ')}</span>
          <span className="sub text-[13px]">{m.directions} · {lagosDay(m.prescribedAt)}{m.prescribedBy ? ` · ${m.prescribedBy}` : ''}</span>
        </li>
      ))}</ul> : <p className="sub text-sm">No medicines on record.</p>}
    </Panel>
  )
  const results = (
    <Panel label="Results"><Title>Results</Title>
      {r.results.length ? <ul className="flex flex-col gap-2">{r.results.map((x) => (
        <li key={x.orderId}>
          <Link to={x.resultId ? `/results?open=${x.resultId}` : '/orders'} className="flex items-center justify-between rounded-xl bg-desk p-3">
            <span className="flex flex-col"><span className="font-semibold">{x.test}</span><span className="sub text-[13px]">{lagosDay(x.orderedAt)} · <span className="font-mono">{x.reference}</span></span></span>
            <Pill tone={x.signedAt ? 'safe' : x.reportedAt ? 'kola' : 'muted'}>{x.signedAt ? 'Signed' : x.reportedAt ? 'To sign' : 'Waiting'}</Pill>
          </Link>
        </li>
      ))}</ul> : <p className="sub text-sm">No tests yet.</p>}
    </Panel>
  )
  const stays = (
    <Panel label="Stays"><Title>Stays</Title>
      {r.stays.length ? <ul className="flex flex-col gap-2">{r.stays.map((s) => (
        <li key={s.id} className="flex items-center justify-between rounded-xl bg-desk p-3">
          <span className="flex flex-col"><span className="font-semibold">{[s.ward, s.bed].filter(Boolean).join(' · ') || 'Waiting for a bed'}</span><span className="sub text-[13px]">{s.reason ?? ''} · {lagosDay(s.admittedAt ?? s.requestedAt)}{s.dischargedAt ? ` to ${lagosDay(s.dischargedAt)}` : ''}</span></span>
          <Pill tone={s.status === 'ADMITTED' ? 'kola' : 'muted'}>{s.status.toLowerCase().replace('_', ' ')}</Pill>
        </li>
      ))}</ul> : <p className="sub text-sm">No hospital stays.</p>}
    </Panel>
  )

  return (
    <>
      <nav aria-label="Breadcrumb" className="text-sm"><Link to="/patients" className="font-semibold text-indigo">Patients</Link> <span className="sub">/ {p.name}</span></nav>
      <Panel label="Patient">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar ini={initials(p.name)} size={60} />
          <div className="flex flex-1 flex-col gap-1.5">
            <h1 className="font-display text-[28px] leading-tight font-bold">{p.name}</h1>
            <p className="sub text-sm">{patientLine(p)} · <span className="font-mono">{p.hospitalNumber}</span>{r.patientSince ? ` · patient since ${r.patientSince.slice(0, 4)}` : ''}</p>
            <div className="flex flex-wrap gap-1.5">
              {r.allergies.length ? r.allergies.map((a) => <Pill key={a.id} tone="alarm">! Allergic to {a.substance.toLowerCase()}{a.reaction ? ` (${a.reaction})` : ''}</Pill>) : <Pill tone="safe">No allergies recorded</Pill>}
              {onWard && <Pill tone="kola">On {onWard.ward}{onWard.bed ? `, ${onWard.bed}` : ''}</Pill>}
              <Pill>Contact details encrypted</Pill>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {onWard ? <Link to="/discharge" className={btn.secondary}>Discharge</Link> : <Link to="/admit" className={btn.secondary}>Admit</Link>}
            <Link to="/theatre/book" className={btn.secondary}>Book a surgery</Link>
            <Link to={`/patients/${p.id}/note`} className={btn.primary}>Start visit note</Link>
          </div>
        </div>
        <div role="tablist" aria-label="Record" className="flex gap-1 overflow-x-auto border-b border-rule">
          {TABS.map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === t ? 'border-indigo text-indigo' : 'sub border-transparent'}`}>{t}</button>
          ))}
        </div>
      </Panel>

      {tab === 'Overview' && (
        <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
          <div className="flex flex-col gap-5"><Vitals v={r.vitals} />{visits}</div>
          <div className="flex flex-col gap-5">
            <Panel label="Allergies"><Title>Allergies</Title>
              {r.allergies.map((a) => <p key={a.id} className="text-sm"><span className="font-semibold">{a.substance}</span>{a.reaction ? ` · ${a.reaction}` : ''} <span className="sub">· {lagosDay(a.recordedAt)}{a.recordedBy ? `, ${a.recordedBy}` : ''}</span></p>)}
              <AddAllergy id={p.id} />
            </Panel>
            {medicines}
            {results}
            {r.callNotes.length > 0 && (
              <Panel label="Call notes"><Title>Call notes</Title>
                <ul className="flex flex-col divide-y divide-rule">{r.callNotes.map((n, i) => (
                  <li key={i} className="flex flex-col gap-0.5 py-2 text-sm">
                    <p className="whitespace-pre-line">{n.body}</p>
                    <p className="sub text-xs">{lagosDay(n.at)} · {n.by}{n.with ? ` with ${n.with}` : ''}</p>
                  </li>
                ))}</ul>
              </Panel>
            )}
            <AppCodePanel id={p.id} hospitalNumber={p.hospitalNumber} />
            <Panel label="Next of kin"><Title>Next of kin</Title>
              {r.nextOfKin ? (
                <>
                  <p className="font-semibold">{r.nextOfKin.name}{r.nextOfKin.relationship ? ` · ${r.nextOfKin.relationship}` : ''}</p>
                  {r.nextOfKin.phoneEnd && <p className="sub font-mono text-sm">••• ••• {r.nextOfKin.phoneEnd}</p>}
                  <p className="sub text-[13px]">The full number is kept encrypted. Ask the front desk to call.</p>
                </>
              ) : <p className="sub text-sm">None on file.</p>}
            </Panel>
          </div>
        </div>
      )}
      {tab === 'Visits' && visits}
      {tab === 'Results' && results}
      {tab === 'Medicines' && medicines}
      {tab === 'Stays' && stays}
    </>
  )
}

export default RecordLive
