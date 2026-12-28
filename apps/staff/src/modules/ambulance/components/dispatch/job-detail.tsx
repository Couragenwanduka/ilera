import JobRoute from '../job-route'
import { useJobFee } from '../../hooks/use-ambulance'
import { naira } from '@/lib/format'
import { Link } from 'react-router'
import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Pill, Title } from '@/components/ui'
import { PRIORITY_TEXT, PRIORITY_TONE } from '../../lib/priority'
import { useAcceptHandover, useAmbulanceJob, useDispatchJob, useJobDestination, useJobNote, useStopJob, useTriageJob } from '../../hooks/use-ambulance'
import { JOB_STATUS } from '../../lib/format'
import type { AmbulanceJob, JobPriority, Van } from '../../types'
import { lagosTime, minutesBetween } from '@/lib/format'



const FEE: Record<string, string> = {
  PENDING: 'Being worked out, within 2 minutes',
  NO_PRICE: 'Not charged: the ambulance price is not set',
  NO_DISTANCE: 'Not charged yet: no road distance from the map',
  NO_PATIENT: 'Waiting: the patient is not on a record yet',
}

/** The trip's fee, billed after the handover. */
const FeeLine = ({ id }: { id: string }) => {
  const fee = useJobFee(id, true)
  const f = fee.data
  if (!f?.state) return null
  return (
    <p className="text-sm">
      <span className="font-semibold">Fee: </span>
      {f.state === 'CHARGED' && f.kobo != null ? `${naira(f.kobo)} on the bill (${f.km} km)` : FEE[f.state]}
      {f.state === 'NO_PATIENT' && f.kobo != null ? ` · ${naira(f.kobo)} once linked` : ''}
    </p>
  )
}

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="flex flex-col gap-0.5 rounded-xl bg-desk px-3.5 py-2.5"><dt className="sub text-xs">{k}</dt><dd className="text-[15px]">{children}</dd></div>
)

const Failed = ({ error }: { error: Error | null }) =>
  error ? <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{error.message}</p> : null

// One job, for the control room and the door. Sending help never asks "are you sure".
const JobDetail = ({ id, freeVans }: { id: string; freeVans: Van[] }) => {
  const confirm = useConfirm()
  const job = useAmbulanceJob(id)
  const triage = useTriageJob()
  const dispatch = useDispatchJob()
  const destination = useJobDestination()
  const note = useJobNote()
  const stop = useStopJob()
  const accept = useAcceptHandover()
  const [text, setText] = useState('')
  const [goingTo, setGoingTo] = useState('')
  const [reason, setReason] = useState('')

  if (job.isPending) return <Loading label="Loading the job" />
  if (job.isError) return <ErrorCard title="We could not load this job." body={job.error.message} />
  const j: AmbulanceJob = job.data
  const live = !['CLOSED', 'CANCELLED', 'PASSED_ON'].includes(j.status)
  const who = j.patientName ? `${j.patientName}${j.hospitalNumber ? ` · ${j.hospitalNumber}` : ''}` : j.patientDescription ?? 'Not known yet'

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl font-bold">{j.complaint}</h2>
        {j.priority ? <Pill tone={PRIORITY_TONE[j.priority]}>{j.priority}</Pill> : <Pill tone="kola">Needs triage</Pill>}
        <span className="sub ml-auto font-mono text-sm">{j.reference}</span>
      </div>
      <p className="text-sm font-semibold">{JOB_STATUS[j.status]} · {minutesBetween(j.createdAt, j.closedAt)} min since the {j.source === 'APP' ? 'request' : 'call'}</p>
      {live && j.source === 'CALL' && <Link to={`/nurse/ambulance/call?job=${j.id}`} className={`${btn.small} self-start`}>Open the call screen</Link>}
      <dl className="grid gap-2 sm:grid-cols-2">
        <Row k="Patient">{who}{j.allergies.length > 0 && <span className="block text-sm font-semibold text-[#8A3F0E]">! Allergic to {j.allergies.join(', ')}</span>}</Row>
        <Row k="Caller">{j.callerName ?? 'Not given'}{j.callerPhone && <> · <a className="font-mono font-semibold text-accent" href={`tel:${j.callerPhone}`}>{j.callerPhone}</a></>}</Row>
        <Row k="Where">{j.locationText}{j.latitude != null ? ' · pin from the phone' : ''}</Row>
        <Row k="Van">{j.van ? `${j.van}${j.crew.length ? ` · ${j.crew.join(' and ')}` : ''}` : 'None yet'}</Row>
        <Row k="Going to">{j.destination}</Row>
        {j.closeReason && <Row k={j.status === 'PASSED_ON' ? 'Passed on' : 'Cancelled'}>{j.closeReason}</Row>}
      </dl>
      <JobRoute job={j} />
      {(j.status === 'CLOSED') && <FeeLine id={j.id} />}

      {j.status === 'NEW' && (
        <section aria-label="Send a van" className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-line p-3.5">
          <Title>How urgent</Title>
          <div role="radiogroup" aria-label="How urgent" className="flex flex-wrap gap-2">
            {(['RED', 'AMBER', 'GREEN'] as JobPriority[]).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={j.priority === p} disabled={triage.isPending}
                onClick={() => triage.mutate({ id: j.id, priority: p })}
                className={`h-10 rounded-xl px-3 text-sm font-semibold ${j.priority === p ? 'bg-ink text-white' : 'border border-line bg-white'}`}>{PRIORITY_TEXT[p]}</button>
            ))}
          </div>
          <Title>Send a van</Title>
          {freeVans.length === 0 ? (
            <Note tone="kola">No van is free. Pass the job to the state ambulance service or a partner, below.</Note>
          ) : (
            <div className="flex flex-wrap gap-2">
              {freeVans.map((v) => (
                <button key={v.id} type="button" className={btn.primary} disabled={!j.priority || dispatch.isPending}
                  onClick={() => dispatch.mutate({ id: j.id, ambulanceId: v.id })}>
                  Send {v.callSign}{v.crew.length ? ` · ${v.crew.map((c) => c.split(' ')[0]).join(', ')}` : ''}
                </button>
              ))}
            </div>
          )}
          {!j.priority && <p className="sub text-[13px]">Set how urgent it is, then send.</p>}
          <Failed error={triage.error ?? dispatch.error} />
        </section>
      )}

      {j.status === 'AT_HOSPITAL' && j.handover && (
        <section aria-label="Handover" className="flex flex-col gap-2 rounded-2xl bg-teal-soft p-3.5 text-[#0D3B37]">
          <Title>Handover from {j.van}</Title>
          <dl className="flex flex-col gap-1.5 text-[15px]">
            {([['What happened', j.handover.mechanism], ['Injuries', j.handover.injuries], ['Signs', j.handover.signs], ['Treatment', j.handover.treatment]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-xs font-semibold">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          <button type="button" className={btn.primary} disabled={accept.isPending} onClick={() => accept.mutate(j.id)}>
            {accept.isPending ? 'Saving…' : 'Accept the handover'}
          </button>
          <Failed error={accept.error} />
        </section>
      )}
      {j.status === 'CLOSED' && <p className={btn.done} role="status">✓ Handed over{j.acceptedBy ? ` to ${j.acceptedBy}` : ''}{j.closedAt ? ` · ${lagosTime(j.closedAt)}` : ''}</p>}

      {live && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (goingTo.trim()) destination.mutate({ id: j.id, destination: goingTo.trim() }, { onSuccess: () => setGoingTo('') }) }}>
          <input aria-label="Change where the van goes" className={inputCls} value={goingTo} onChange={(e) => setGoingTo(e.target.value)} placeholder="Going somewhere else? e.g. Teaching hospital, Ituku-Ozalla" />
          <button className={btn.small + ' h-auto'} disabled={!goingTo.trim() || destination.isPending}>Change</button>
        </form>
      )}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) note.mutate({ id: j.id, text: text.trim() }, { onSuccess: () => setText('') }) }}>
        <input aria-label="Add a note" className={inputCls} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note for the job, e.g. gate is open" />
        <button className={btn.small + ' h-auto'} disabled={!text.trim() || note.isPending}>Add</button>
      </form>
      <Failed error={destination.error ?? note.error} />

      <section aria-label="What happened">
        <Title>What happened</Title>
        <ol className="mt-2 flex flex-col gap-1.5">
          {j.events.map((e) => (
            <li key={e.id} className="flex gap-3 text-[15px]">
              <span className="w-12 flex-none font-mono text-xs text-muted">{lagosTime(e.at)}</span>
              <span className="flex-1">{e.kind === 'VITALS' && <span className="font-semibold">Readings: </span>}{e.text}{e.by && <span className="sub text-[13px]"> · {e.by}</span>}</span>
            </li>
          ))}
        </ol>
      </section>

      {live && j.status !== 'AT_HOSPITAL' && (
        <details className="rounded-2xl border border-line p-3.5">
          <summary className="cursor-pointer text-sm font-semibold">Cancel or pass on this job</summary>
          <div className="mt-3 flex flex-col gap-2">
            <input aria-label="Why" className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why, e.g. state ambulance is closer, or the caller says he is better" />
            <div className="flex flex-wrap gap-2">
              {([[true, 'Pass on'], [false, 'Cancel the job']] as const).map(([passOn, label]) => (
                <button key={label} type="button" className={btn.small} disabled={!reason.trim() || stop.isPending}
                  onClick={async () => {
                    if (await confirm({ title: `${label}?`, body: `${j.van ? `${j.van} comes back and is free again. ` : ''}The caller should know who is coming instead.`, yes: label, tone: 'alarm' })) {
                      stop.mutate({ id: j.id, text: reason.trim(), passOn }, { onSuccess: () => setReason('') })
                    }
                  }}>{label}</button>
              ))}
            </div>
            <Failed error={stop.error} />
          </div>
        </details>
      )}
    </div>
  )
}

export default JobDetail
