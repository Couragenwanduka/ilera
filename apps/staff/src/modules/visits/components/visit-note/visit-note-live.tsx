import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Avatar, Note, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { initials, lagosTime } from '@/lib/format'
import { PrescribeCard } from '@/modules/pharmacy'
import { DictateButton } from '@/modules/dictation'
import { useDoctorDay, useFinishVisit, useSaveNote, useVisitNote } from '../../hooks/use-visits'
import type { FollowUp, NoteDraft, VisitDetail, VisitNote } from '../../types'
import { AllergyPills } from '../status-pills'

const FOLLOW: Array<[FollowUp, string]> = [['WEEKS_2', 'In 2 weeks'], ['WEEKS_4', 'In 4 weeks'], ['MONTHS_3', 'In 3 months'], ['NONE', 'No follow-up']]
// No note yet (null) starts an empty draft.
const draftOf = (n: VisitNote | null): NoteDraft => ({ notes: n?.notes ?? '', diagnosis: n?.diagnosis ?? '', plainWords: n?.plainWords ?? '', followUp: n?.followUp ?? 'NONE' })

const Editor = ({ visit, note }: { visit: VisitDetail; note: VisitNote | null }) => {
  const confirm = useConfirm()
  const navigate = useNavigate()
  const save = useSaveNote()
  const finish = useFinishVisit()
  const [d, setD] = useState<NoteDraft>(() => draftOf(note))
  const dirty = JSON.stringify(d) !== JSON.stringify(draftOf(note))
  const set = (k: keyof NoteDraft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  const p = visit.patient
  const locked = note?.locked ?? false

  return (
    <>
      <PageHead kicker={<>Visit note · arrived {lagosTime(visit.arrivedAt)}</>} title={p.name}
        right={<Link to={`/patients/${p.id}`} className={btn.secondary}>Open the record</Link>} />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Notes"><Title>Notes</Title>
            <label className="flex flex-col gap-1 text-sm font-semibold">What you found and did<textarea rows={6} className={inputCls} value={d.notes} onChange={set('notes')} disabled={locked} /></label>
            {!locked && <DictateButton onText={(t) => setD((x) => ({ ...x, notes: x.notes ? `${x.notes.trimEnd()}\n${t}` : t }))} />}
            <label className="flex flex-col gap-1 text-sm font-semibold">Diagnosis<input className={inputCls} value={d.diagnosis} onChange={set('diagnosis')} disabled={locked} placeholder="e.g. High blood pressure · I10" /></label>
          </Panel>
          <Panel label="For the patient"><Title>For the patient, in plain words</Title>
            <textarea rows={4} aria-label="For the patient" className={inputCls} value={d.plainWords} onChange={set('plainWords')} disabled={locked} />
            <p className="sub text-[13px]">The patient sees only this part in their app, once the visit is finished. Not your notes above.</p>
            <fieldset className="flex flex-wrap gap-2" disabled={locked}>
              <legend className="mb-1.5 text-sm font-semibold">Follow-up</legend>
              {FOLLOW.map(([v, l]) => (
                <button key={v} type="button" aria-pressed={d.followUp === v} onClick={() => setD({ ...d, followUp: v })}
                  className={`h-10 rounded-xl px-3 text-sm font-semibold ${d.followUp === v ? 'bg-indigo text-white' : 'border border-line bg-white'}`}>{l}</button>
              ))}
            </fieldset>
          </Panel>
          {save.isError && <Note tone="alarm">{save.error.message}</Note>}
          {finish.isError && <Note tone="alarm">{finish.error.message}</Note>}
          {locked ? <Note>This visit is finished, so the note is locked.</Note> : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={btn.secondary} disabled={!dirty || save.isPending} onClick={() => save.mutate({ id: visit.id, ...d })}>{save.isPending ? 'Saving…' : 'Save'}</button>
              <button type="button" className={`${btn.primary} flex-1`} disabled={save.isPending || finish.isPending} onClick={async () => {
                if (!await confirm({ title: 'Finish this visit?', body: 'The note locks, and the patient sees the plain-words part.', yes: 'Finish visit' })) return
                if (dirty) await save.mutateAsync({ id: visit.id, ...d })
                finish.mutate(visit.id, { onSuccess: () => navigate('/') })
              }}>Save and finish visit</button>
              <span className="sub text-[13px]" role="status">{dirty ? 'Not saved yet' : note?.savedAt ? `Saved ${lagosTime(note.savedAt)}` : ''}</span>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Patient">
            <div className="flex items-center gap-3"><Avatar ini={initials(p.name)} size={44} /><span className="flex flex-col"><span className="font-semibold">{p.name}</span><span className="sub font-mono text-xs">{p.hospitalNumber}</span></span></div>
            <AllergyPills allergies={p.allergies} />
            {visit.reason && <p className="text-sm"><span className="sub">Came in for </span>{visit.reason}</p>}
          </Panel>
          {!locked && <PrescribeCard visitId={visit.id} patient={p} />}
        </div>
      </div>
    </>
  )
}

// The note for the visit the doctor has open with this patient now.
const NoteLive = () => {
  const { id } = useParams()
  const day = useDoctorDay()
  const visit = day.data?.withYou?.patient.id === id ? day.data!.withYou : null
  const note = useVisitNote(visit?.id ?? null)
  if (day.isPending) return <Loading label="Loading the visit" />
  if (day.isError) return <ErrorCard title="We could not load your visits." body={day.error.message} />
  if (!visit) return <ErrorCard title="This patient is not with you now." body="Start the visit from Today first. Finished visits are read from the patient record." />
  if (note.isPending) return <Loading label="Loading the note" />
  if (note.isError) return <ErrorCard title="We could not load the note." body={note.error.message} />
  return <Editor key={visit.id} visit={visit} note={note.data} />
}

export default NoteLive
