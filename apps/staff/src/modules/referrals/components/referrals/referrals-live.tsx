import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { Check, Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { lagosDay, shortDate } from '@/lib/format'
import { PatientPicker, type PatientSummary } from '@/modules/records'
import {
  useAcceptReferral, useBookReferral, useCancelReferral, useDeclineReferral, useDepartments, useReferralBoard, useReferralLetter, useSendReferral,
} from '../../hooks/use-referrals'
import type { Referral, ReferralStatus } from '../../types'

const STATUS: Record<ReferralStatus, [string, 'muted' | 'indigo' | 'kola' | 'safe' | 'alarm']> = {
  SENT: ['Waiting for a yes', 'muted'], ACCEPTED: ['Accepted, to book', 'indigo'], BOOKED: ['Booked', 'kola'],
  SEEN: ['Seen, letter back', 'safe'], DECLINED: ['Declined', 'alarm'], CANCELLED: ['Cancelled', 'muted'],
}

const NewForm = ({ onDone }: { onDone: () => void }) => {
  const confirm = useConfirm()
  const depts = useDepartments()
  const send = useSendReferral()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const [f, setF] = useState({ department: '', reason: '', urgent: false })
  const ready = patient && f.department && f.reason.trim()
  return (
    <Panel label="Refer a patient">
      <Title>Refer a patient</Title>
      <PatientPicker today={[]} patient={patient} onPick={setPatient} />
      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">To
          <select className={inputCls} value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })}>
            <option value="">Pick a clinic</option>
            {depts.data?.map((d) => <option key={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Why, in a line
          <input className={inputCls} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. kidney function going down" />
        </label>
      </div>
      <Check on={f.urgent} onChange={(urgent) => setF({ ...f, urgent })} label="Urgent" sub="They are asked to answer today" />
      {send.isError && <Note tone="alarm">{send.error.message}</Note>}
      <div className="flex gap-2">
        <button type="button" className={btn.primary} disabled={!ready || send.isPending} onClick={async () => {
          if (patient && await confirm({ title: 'Send this referral?', body: `${f.department} gets it now.`, yes: 'Send referral' })) send.mutate({ patientId: patient.id, ...f, reason: f.reason.trim() }, { onSuccess: onDone })
        }}>Send referral</button>
        <button type="button" className={btn.secondary} onClick={onDone}>Cancel</button>
      </div>
    </Panel>
  )
}

const Incoming = ({ r }: { r: Referral }) => {
  const accept = useAcceptReferral()
  const decline = useDeclineReferral()
  const book = useBookReferral()
  const letter = useReferralLetter()
  const [mode, setMode] = useState<null | 'decline' | 'book' | 'letter'>(null)
  const [text, setText] = useState('')
  const [slot, setSlot] = useState({ date: '', time: '09:00' })
  const err = accept.error ?? decline.error ?? book.error ?? letter.error
  const close = () => { setMode(null); setText('') }
  return (
    <div className="flex flex-col gap-2">
      {r.status === 'SENT' && !mode && (
        <div className="flex gap-2">
          <button type="button" className={btn.small} disabled={accept.isPending} onClick={() => accept.mutate(r.id)}>Accept</button>
          <button type="button" className={btn.small} onClick={() => setMode('decline')}>Decline</button>
        </div>
      )}
      {r.status === 'ACCEPTED' && !mode && <button type="button" className={btn.small} onClick={() => setMode('book')}>Book a time</button>}
      {r.status === 'BOOKED' && !mode && <button type="button" className={btn.small} onClick={() => setMode('letter')}>Write the letter back</button>}
      {mode === 'book' && (
        <div className="flex flex-wrap items-end gap-2">
          <input type="date" aria-label="Day" className={`${inputCls} max-w-[170px]`} value={slot.date} onChange={(e) => setSlot({ ...slot, date: e.target.value })} />
          <input type="time" aria-label="Time" step={900} className={`${inputCls} max-w-[120px]`} value={slot.time} onChange={(e) => setSlot({ ...slot, time: e.target.value })} />
          <button type="button" className={btn.small} disabled={!slot.date || book.isPending} onClick={() => book.mutate({ id: r.id, ...slot }, { onSuccess: close })}>Book</button>
          <button type="button" className={btn.small} onClick={close}>Cancel</button>
        </div>
      )}
      {(mode === 'decline' || mode === 'letter') && (
        <div className="flex flex-col gap-2">
          <textarea rows={mode === 'letter' ? 4 : 2} aria-label={mode === 'letter' ? 'Letter' : 'Why not'} className={inputCls} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={mode === 'letter' ? 'What you found and what happens next' : 'Why this clinic is not the right place'} />
          <div className="flex gap-2">
            <button type="button" className={btn.small} disabled={!text.trim() || decline.isPending || letter.isPending}
              onClick={() => mode === 'letter' ? letter.mutate({ id: r.id, text }, { onSuccess: close }) : decline.mutate({ id: r.id, reason: text }, { onSuccess: close })}>
              {mode === 'letter' ? 'Send the letter' : 'Decline'}
            </button>
            <button type="button" className={btn.small} onClick={close}>Cancel</button>
          </div>
        </div>
      )}
      {err && <p role="alert" className="text-sm text-alarm">! {err.message}</p>}
    </div>
  )
}

const Card = ({ r, incoming }: { r: Referral; incoming: boolean }) => {
  const confirm = useConfirm()
  const cancel = useCancelReferral()
  const [label, tone] = STATUS[r.status]
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-rule bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={`/patients/${r.patient.id}`} className="font-semibold text-indigo">{r.patient.name} <span className="sub font-mono text-xs">{r.patient.hospitalNumber}</span></Link>
        <span className="flex gap-1.5">{r.urgent && <Pill tone="alarm">Urgent</Pill>}<Pill tone={tone}>{label}</Pill></span>
      </div>
      <p className="text-[15px]">{r.reason}</p>
      <p className="sub text-[13px]">
        {incoming ? `From ${[r.fromDoctor, r.fromDepartment].filter(Boolean).join(', ')}` : `To ${r.toDepartment}`} · sent {lagosDay(r.sentAt)}
        {r.appointmentDate && ` · booked ${shortDate(r.appointmentDate)}${r.appointmentTime ? ` ${r.appointmentTime.slice(0, 5)}` : ''}`}
      </p>
      {r.declineReason && <Note tone="alarm">{r.answeredBy ? `${r.answeredBy}: ` : ''}{r.declineReason}</Note>}
      {r.letter && <Note tone="safe"><span className="whitespace-pre-line">{r.letter}</span></Note>}
      {incoming && <Incoming r={r} />}
      {!incoming && (r.status === 'SENT' || r.status === 'ACCEPTED') && (
        <button type="button" className={`${btn.small} self-start`} disabled={cancel.isPending}
          onClick={async () => { if (await confirm({ title: 'Cancel this referral?', body: `${r.toDepartment} will no longer see it.`, yes: 'Cancel referral' })) cancel.mutate(r.id) }}>Cancel</button>
      )}
    </li>
  )
}

// Referrals the doctor sent, and ones sent to their clinic.
const ReferralsLive = () => {
  const board = useReferralBoard()
  const [adding, setAdding] = useState(false)
  return (
    <>
      <PageHead kicker="Patients sent between clinics" title="Referrals"
        right={<button type="button" className={btn.primary} aria-expanded={adding} onClick={() => setAdding(!adding)}>Refer a patient</button>} />
      {adding && <NewForm onDone={() => setAdding(false)} />}
      {board.isPending && <Loading label="Loading referrals" />}
      {board.isError && <ErrorCard title="We could not load referrals." body={board.error.message} />}
      {board.data && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Panel label="Sent to your clinic"><Title>Sent to your clinic</Title>
            {board.data.incoming.length ? <ul className="flex flex-col gap-2">{board.data.incoming.map((r) => <Card key={r.id} r={r} incoming />)}</ul> : <p className="sub text-sm">Nothing waiting.</p>}
          </Panel>
          <Panel label="You sent"><Title>You sent</Title>
            {board.data.sent.length ? <ul className="flex flex-col gap-2">{board.data.sent.map((r) => <Card key={r.id} r={r} incoming={false} />)}</ul> : <p className="sub text-sm">No referrals sent yet.</p>}
          </Panel>
        </div>
      )}
    </>
  )
}

export default ReferralsLive
