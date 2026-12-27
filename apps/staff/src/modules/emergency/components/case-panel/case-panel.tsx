import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { Note, Panel } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { PatientPicker, type PatientSummary } from '@/modules/records'
import { useCaseBay, useCaseColour, useCaseNote, useCaseSeen, useCloseCase, useDoctors, useErCase, useLinkCase, usePage } from '../../hooks/use-er'
import { COLOUR, OUTCOMES } from '../../lib/colour'
import type { BayLine, Colour, ErCase, Outcome } from '../../types'
import CaseVitals from './case-vitals'

const PageDoctor = ({ c }: { c: ErCase }) => {
  const doctors = useDoctors()
  const page = usePage()
  const [doctorId, setDoctorId] = useState('')
  const open = c.pages.find((p) => !p.closedAt)
  const place = c.bay ?? 'Emergency'
  return (
    <div className="flex flex-col gap-2">
      {open && <Note tone={open.answer === 'COMING' ? 'safe' : 'kola'}>{open.passedToDoctor ?? open.doctor}: {open.answer === 'COMING' ? `coming · said yes ${open.answeredAt ? lagosTime(open.answeredAt) : ''}` : `paged ${lagosTime(open.pagedAt)}, no answer yet`}</Note>}
      <div className="flex flex-wrap gap-2">
        <select aria-label="Doctor to page" className={`${inputCls} max-w-[240px]`} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          <option value="">Pick a doctor</option>
          {doctors.data?.map((d) => <option key={d.id} value={d.id}>Dr {d.firstName} {d.lastName} · {d.department}</option>)}
        </select>
        {/* No confirm step: paging in an emergency must be one tap. */}
        <button type="button" className={`${btn.primary} flex-1`} disabled={!doctorId || page.isPending}
          onClick={() => page.mutate({ caseId: c.id, doctorId, place, summary: `${c.colour} · ${c.complaint}`.slice(0, 200) }, { onSuccess: () => setDoctorId('') })}>
          {open ? 'Page another doctor' : 'Page the doctor'}
        </button>
      </div>
      {page.isError && <p role="alert" className="text-sm text-alarm">! {page.error.message}</p>}
    </div>
  )
}

const LinkRecord = ({ c }: { c: ErCase }) => {
  const link = useLinkCase()
  const [p, setP] = useState<PatientSummary | null>(null)
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-desk p-3">
      <p className="text-sm font-semibold">Found who they are? Link their record</p>
      <PatientPicker today={[]} patient={p} onPick={setP} />
      {p && <button type="button" className={btn.small} disabled={link.isPending} onClick={() => link.mutate({ id: c.id, patientId: p.id })}>Link {p.name}</button>}
      {link.isError && <p role="alert" className="text-sm text-alarm">! {link.error.message}</p>}
    </div>
  )
}

const Close = ({ c }: { c: ErCase }) => {
  const confirm = useConfirm()
  const close = useCloseCase()
  const [outcome, setOutcome] = useState<Outcome | ''>('')
  const [note, setNote] = useState('')
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <select aria-label="What happened next" className={`${inputCls} max-w-[260px]`} value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>
          <option value="">When they are stable…</option>
          {OUTCOMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input aria-label="Note" placeholder="Note (optional)" className={`${inputCls} flex-1`} value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className={btn.secondary} disabled={!outcome || close.isPending}
          onClick={async () => { if (outcome && await confirm({ title: 'Close this case?', body: 'It leaves the board and any open page is closed.', yes: 'Close case' })) close.mutate({ id: c.id, outcome, note }) }}>Close case</button>
      </div>
      {outcome === 'THEATRE' && <Link to="/theatre/book" className="text-sm font-semibold text-indigo">Book the theatre</Link>}
      {outcome === 'ADMITTED' && <Link to="/admit" className="text-sm font-semibold text-indigo">Open the admit form</Link>}
      {outcome === 'DIED' && <Link to={`/record-death?case=${c.id}`} className="text-sm font-semibold text-indigo">Record the death (doctor)</Link>}
      {close.isError && <p role="alert" className="text-sm text-alarm">! {close.error.message}</p>}
    </div>
  )
}

// One emergency case: readings, what happened, and the next steps for the role looking at it.
const CasePanel = ({ id, role, bays }: { id: string; role: 'NURSE' | 'DOCTOR'; bays?: BayLine[] }) => {
  const kase = useErCase(id)
  const colour = useCaseColour()
  const bay = useCaseBay()
  const note = useCaseNote()
  const seen = useCaseSeen()
  const [text, setText] = useState('')
  if (kase.isPending) return <Loading label="Loading the case" />
  if (kase.isError) return <ErrorCard title="We could not load this case." body={kase.error.message} />
  const c = kase.data
  const who = c.patient?.name ?? c.description ?? 'Not known yet'
  const open = c.status === 'OPEN'
  const err = colour.error ?? bay.error ?? note.error ?? seen.error

  return (
    <Panel label={who}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-display text-xl font-bold">{who}</p>
          <p className="sub text-sm">{c.bay ?? 'Waiting'} · {c.complaint} · in {c.minutesIn} min · <span className="font-mono">{c.reference}</span></p>
          {c.patient && c.patient.allergies.length > 0 && <p className="text-sm font-semibold text-alarm">! Allergic to {c.patient.allergies.join(', ')}</p>}
        </div>
        <span className={`rounded px-2 py-0.5 font-mono text-xs ${COLOUR[c.colour].card}`}>{COLOUR[c.colour].tag}</span>
      </div>
      {c.weaponWound && <Note tone="kola">Weapon wound. Treat first: the police form never comes before care.</Note>}
      <CaseVitals c={c} />

      <ol className="flex max-h-56 flex-col gap-2 overflow-y-auto border-l-2 border-mist pl-3">
        {c.events.map((e, i) => <li key={i} className="text-sm"><span className="font-mono text-xs text-muted">{lagosTime(e.at)}</span> · {e.text}{e.by ? <span className="sub"> · {e.by}</span> : null}</li>)}
      </ol>

      {open && (
        <>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) note.mutate({ id: c.id, text: text.trim() }, { onSuccess: () => setText('') }) }}>
            <input aria-label="What was done" placeholder="What was done (e.g. drip running)" className={inputCls} value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className={btn.small} disabled={!text.trim() || note.isPending}>Add</button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <span className="sub text-xs font-semibold">Colour</span>
            {(['RED', 'AMBER', 'GREEN'] as Colour[]).map((k) => (
              <button key={k} type="button" aria-pressed={c.colour === k} disabled={colour.isPending} onClick={() => c.colour !== k && colour.mutate({ id: c.id, colour: k })}
                className={`h-9 rounded-xl px-3 font-mono text-xs font-medium ${c.colour === k ? COLOUR[k].card : 'border border-line bg-white'}`}>{k}</button>
            ))}
            {bays && (
              <select aria-label="Bay" className="ml-auto h-9 rounded-xl border border-line bg-white px-2 text-sm" value={c.bay ?? ''} onChange={(e) => bay.mutate({ id: c.id, bay: e.target.value })}>
                <option value="" disabled>Move to a bay</option>
                {bays.map((b) => <option key={b.code} value={b.code} disabled={!!b.occupant && b.occupant.id !== c.id}>{b.label}{b.occupant && b.occupant.id !== c.id ? ' (in use)' : ''}</option>)}
              </select>
            )}
          </div>
          {role === 'NURSE' && <PageDoctor c={c} />}
          {role === 'DOCTOR' && !c.seenAt && <button type="button" className={btn.primary} disabled={seen.isPending} onClick={() => seen.mutate(c.id)}>I'm with them now</button>}
          {c.seenBy && <p className="sub text-sm">With {c.seenBy} since {c.seenAt ? lagosTime(c.seenAt) : ''}</p>}
          {!c.patient && <LinkRecord c={c} />}
          <Close c={c} />
        </>
      )}
      {!open && <Note>Closed{c.outcome ? ` · ${OUTCOMES.find(([v]) => v === c.outcome)?.[1]}` : ''}{c.closedBy ? ` · ${c.closedBy}` : ''}</Note>}
      {err && <p role="alert" className="text-sm text-alarm">! {err.message}</p>}
      <Note tone="safe">Treat first. Nobody is asked for money or a police report before care.</Note>
    </Panel>
  )
}

export default CasePanel
