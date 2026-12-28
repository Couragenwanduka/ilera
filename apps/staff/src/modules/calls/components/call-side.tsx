import { useState } from 'react'
import { Note, Panel, Switch, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { useStaff } from '@/lib/session'
import { PatientPicker } from '@/modules/records'
import { useAddNote, useCallNotes, useSetAbout, useShare, useShared, useStopSharing } from '../hooks/use-calls'
import type { CallInfo, RecordPart } from '../types'

const PARTS: Array<[RecordPart, string]> = [['ALLERGIES', 'Allergies'], ['MEDICINES', 'Medicines'], ['VITALS', 'Latest readings'], ['RESULTS', 'Tests'], ['STAYS', 'Stays']]

/** Who the call is about. Only staff calls pick; an online visit is about its own patient. */
const About = ({ call }: { call: CallInfo }) => {
  const set = useSetAbout()
  const [changing, setChanging] = useState(false)
  if (call.appointmentId) return null
  return (
    <Panel label="This call is about">
      <Title>This call is about</Title>
      {call.about && !changing ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex flex-1 flex-col"><span className="font-semibold">{call.about.name}</span><span className="sub text-sm"><span className="font-mono">{call.about.hospitalNumber}</span>{call.about.setBy ? ` · picked by ${call.about.setBy}` : ''}</span></span>
          <button type="button" className={btn.small} onClick={() => setChanging(true)}>Change</button>
          <button type="button" className={btn.small} disabled={set.isPending} onClick={() => set.mutate({ id: call.id, patientId: null })}>Clear</button>
        </div>
      ) : (
        <>
          <PatientPicker today={[]} patient={null} onPick={(p) => set.mutate({ id: call.id, patientId: p.id }, { onSuccess: () => setChanging(false) })} />
          <p className="sub text-[13px]">Pick a patient to share part of their record or add the call note to it.</p>
        </>
      )}
      {set.isError && <p role="alert" className="text-sm text-alarm">! {set.error.message}</p>}
    </Panel>
  )
}

/** One part of the record on show to everyone in the call. Doctors and nurses choose it. */
const Sharing = ({ call }: { call: CallInfo }) => {
  const role = useStaff()?.role
  const shared = useShared(call.id, call.status === 'LIVE')
  const share = useShare()
  const stop = useStopSharing()
  if (call.appointmentId || call.status !== 'LIVE' || !call.about) return null
  const s = shared.data
  const canShare = role === 'Doctor' || role === 'Nurse'
  return (
    <Panel label="Shared in the call">
      <Title right={s?.mine ? <button type="button" className={btn.small} onClick={() => stop.mutate(call.id)}>Stop sharing</button> : undefined}>Shared in the call</Title>
      {s ? (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5">
          <p className="font-semibold">{s.title}</p>
          <ul className="flex flex-col gap-1 text-sm">{s.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
          <p className="sub text-xs">{s.mine ? 'You are showing this' : `${s.by} is showing this`} · since {lagosTime(s.at)} · contact details stay hidden</p>
        </div>
      ) : <p className="sub text-sm">Nothing is shared.</p>}
      {canShare && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show part of the record">
          {PARTS.map(([p, l]) => (
            <button key={p} type="button" aria-pressed={s?.part === p} disabled={share.isPending} onClick={() => share.mutate({ id: call.id, part: p })}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${s?.part === p ? 'bg-indigo text-white' : 'chip'}`}>{l}</button>
          ))}
        </div>
      )}
      {share.isError && <p role="alert" className="text-sm text-alarm">! {share.error.message}</p>}
    </Panel>
  )
}

/** Notes from the call. One marked for the record shows on the patient's record. */
const Notes = ({ call }: { call: CallInfo }) => {
  const notes = useCallNotes(call.id)
  const add = useAddNote()
  const [body, setBody] = useState('')
  const [toRecord, setToRecord] = useState(true)
  const first = call.about?.name.split(' ')[0]
  return (
    <Panel label="Call note">
      <Title>Call note</Title>
      {notes.data?.map((n) => (
        <div key={n.id} className="flex flex-col gap-0.5 rounded-xl bg-desk p-3 text-sm">
          <p className="whitespace-pre-line">{n.body}</p>
          <p className="sub text-xs">{n.mine ? 'You' : n.by} · {lagosTime(n.at)} · {n.toRecord ? `on ${first ?? 'the patient'}'s record` : 'this call only'}</p>
        </div>
      ))}
      <form className="flex flex-col gap-2" onSubmit={(e) => {
        e.preventDefault()
        add.mutate({ id: call.id, body: body.trim(), toRecord: toRecord && !!call.about }, { onSuccess: () => setBody('') })
      }}>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">What was agreed
          <textarea rows={3} maxLength={2000} className={inputCls} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        {call.about
          ? <Switch on={toRecord} onChange={setToRecord} label={`Add it to ${first}'s record`} hint={toRecord ? 'With the time and the names of everyone in the call' : 'Kept with this call only'} />
          : <Note>Pick who the call is about to add the note to their record.</Note>}
        {add.isError && <p role="alert" className="text-sm text-alarm">! {add.error.message}</p>}
        <button className={`${btn.small} self-start`} disabled={!body.trim() || add.isPending}>Save the note</button>
      </form>
      <p className="sub text-[13px]">Saved notes are kept as written.</p>
    </Panel>
  )
}

// Beside a staff call or online visit: who it is about, what is shared, and the note.
const CallSide = ({ call }: { call: CallInfo }) => (
  <div className="flex flex-col gap-5">
    <About call={call} />
    <Sharing call={call} />
    <Notes call={call} />
  </div>
)

export default CallSide
