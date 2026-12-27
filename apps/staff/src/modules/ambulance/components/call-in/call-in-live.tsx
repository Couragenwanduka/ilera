import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Note, Panel, Pill, Title } from '@/components/ui'
import { lagosTime, minutesBetween } from '@/lib/format'
import { useAmbulanceBoard, useAmbulanceJob, useJobNote, useLookBack, useOnset } from '../../hooks/use-ambulance'
import { JOB_STATUS } from '../../lib/format'
import { PRIORITY_TONE } from '../../lib/priority'
import type { AmbulanceJob } from '../../types'
import ClockRing from '../clock-ring'

const CPR_STEPS = [
  'Lay them flat on their back, on the floor.',
  'Kneel. Heel of your hand in the middle of the chest, other hand on top.',
  'Push down hard and fast, with the beat on your phone. Let the chest come back up.',
  'Do not stop until the crew takes over. No breaths needed.',
]
const WHILE_WAITING = ['Keep them still and stay with them.', 'Ask someone to open the gate and watch for the van.', 'Keep the phone close. Tell me at once if anything changes.']
const ENDED = ['CLOSED', 'CANCELLED', 'PASSED_ON']
const lagosNowInput = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())

const useTicker = (on: boolean) => {
  const [n, setN] = useState(0)
  useEffect(() => { if (!on) return; const i = window.setInterval(() => setN((s) => s + 1), 1000); return () => window.clearInterval(i) }, [on])
  return [n, () => setN(0)] as const
}

const OnLine = ({ j }: { j: AmbulanceJob }) => {
  const confirm = useConfirm()
  const note = useJobNote()
  const onset = useOnset()
  const lb = useLookBack(j.id)
  const [cpr, setCpr] = useState(false)
  const [secs, resetSecs] = useTicker(cpr)
  const [startedAt, setStartedAt] = useState('')
  const [extra, setExtra] = useState('')
  const [ended, setEnded] = useState(false)
  const started = lb.data?.legs.find((l) => l.key === 'WAITED')?.from ?? null
  const since = started ?? j.createdAt
  const live = !ENDED.includes(j.status)
  const say = (text: string, then?: () => void) => note.mutate({ id: j.id, text }, { onSuccess: then })
  const crewEvents = j.events.slice().reverse()

  const saveOnset = () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
    onset.mutate({ id: j.id, at: `${today}T${startedAt}:00+01:00` }, { onSuccess: () => setStartedAt('') })
  }

  return (
    <>
      <section className={`flex flex-wrap items-center gap-4 rounded-3xl p-5 text-white ${cpr ? 'bg-alarm' : 'bg-[#0D3B37]'}`}>
        <ClockRing mins={minutesBetween(since, null)} label={started ? 'min since it started' : 'min since the call'} />
        <div className="flex flex-1 flex-col gap-1">
          <h1 className="font-display text-2xl font-bold" aria-live="polite">{ended ? 'Call ended' : cpr ? 'On the line · CPR coaching' : 'On the emergency line'}</h1>
          <p className="text-sm opacity-85">{j.callerName ?? 'Caller'}{j.callerPhone ? ` · ${j.callerPhone}` : ''} · {j.patientName ?? j.patientDescription ?? 'patient not known yet'}</p>
          <p className="text-sm opacity-85">{j.reference} · {JOB_STATUS[j.status]}{j.van ? ` · ${j.van}` : ''}</p>
        </div>
        {j.priority && <Pill tone={PRIORITY_TONE[j.priority]}>{j.priority}</Pill>}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          {cpr ? (
            <Panel label="CPR coach">
              <div className="flex flex-wrap items-center gap-5">
                <div className="cpr-beat flex h-36 w-36 flex-none flex-col items-center justify-center rounded-full bg-alarm text-white" aria-hidden="true">
                  <span className="font-display text-3xl font-bold">Push</span><span className="text-sm">110 a minute</span>
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <p className="text-lg font-semibold">They are not breathing. Coach the caller through CPR.</p>
                  <p className="sub font-mono text-sm" role="timer">CPR running {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</p>
                </div>
              </div>
              <p className="sub text-sm">Read these out, one at a time</p>
              <ol className="flex flex-col gap-2">{CPR_STEPS.map((s, i) => <li key={s} className="flex gap-3 rounded-2xl bg-desk p-3 text-[15px]"><span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-alarm text-sm font-semibold text-white">{i + 1}</span>{s}</li>)}</ol>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btn.primary} disabled={note.isPending} onClick={() => say(`Breathing again, by phone, after ${Math.floor(secs / 60)} min ${secs % 60} s of CPR`, () => setCpr(false))}>They are breathing again</button>
                <button type="button" className={btn.secondary} disabled={note.isPending} onClick={() => say('Crew took over CPR', () => setCpr(false))}>The crew took over</button>
              </div>
            </Panel>
          ) : (
            <Panel label="While the van comes">
              <Title>Tell them now, while the van comes</Title>
              <ul className="flex flex-col gap-1.5 rounded-2xl bg-teal-soft p-4 text-[15px] text-[#0D3B37]">{WHILE_WAITING.map((w) => <li key={w}>{w}</li>)}</ul>
              {live && <button type="button" className={btn.alarm} disabled={note.isPending} onClick={() => say('Not breathing. CPR coaching started by phone', () => { resetSecs(); setCpr(true) })}>Not breathing: start CPR coaching</button>}
            </Panel>
          )}
          <Panel label="Add to the job">
            <Title>Add to the job</Title>
            {!started && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-sm font-semibold">When did it start?<input type="time" max={lagosNowInput()} className={`${inputCls} w-36`} value={startedAt} onChange={(e) => setStartedAt(e.target.value)} /></label>
                <button type="button" className={btn.small} disabled={!startedAt || onset.isPending} onClick={saveOnset}>Save</button>
              </div>
            )}
            {started && <p className="text-sm">Started at <span className="font-mono">{lagosTime(started)}</span>, as the caller said.</p>}
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) say(extra.trim(), () => setExtra('')) }}>
              <input aria-label="Note for the crew" placeholder="What the caller says (gate colour, landmark…)" className={inputCls} value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={500} />
              <button type="submit" className={btn.small} disabled={!extra.trim() || note.isPending}>Add</button>
            </form>
            {(note.error ?? onset.error) && <Note tone="alarm">{(note.error ?? onset.error)!.message}</Note>}
          </Panel>
        </div>

        <div className="flex flex-col gap-5">
          <Panel label="On the job">
            <Title>On the job, live</Title>
            <dl className="flex flex-col gap-1.5 text-sm">
              <div><dt className="sub inline">Problem · </dt><dd className="inline">{j.complaint}</dd></div>
              <div><dt className="sub inline">Where · </dt><dd className="inline">{j.locationText}</dd></div>
              {j.allergies.length > 0 && <div className="font-semibold text-[#8A3F0E]">! Allergic to {j.allergies.join(', ')}</div>}
              <div><dt className="sub inline">Going to · </dt><dd className="inline">{j.destination}</dd></div>
            </dl>
            <ol className="flex flex-col gap-2 border-l-2 border-mist pl-3">
              {crewEvents.map((e) => <li key={e.id} className="text-[15px]"><span className="font-mono text-xs text-muted">{lagosTime(e.at)}</span> · {e.text}{e.by ? <span className="sub text-xs"> · {e.by}</span> : null}</li>)}
              {!crewEvents.length && <li className="sub text-sm">Nothing yet.</li>}
            </ol>
          </Panel>
          <Panel label="End the call">
            {ended ? <Link to="/nurse/ambulance/look-back" className={btn.secondary}>Look back on this job</Link> : (
              <button type="button" className={btn.secondary} disabled={note.isPending}
                onClick={async () => { if (await confirm({ title: 'End the call?', body: 'The job stays open. They can call back any time.', yes: 'End the call' })) say('Call ended by the nurse', () => setEnded(true)) }}>End the call</button>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}

// The nurse's screen while the caller is on the line: the clock, first words to say, CPR coach and the crew live.
const CallInLive = () => {
  const [params, setParams] = useSearchParams()
  const id = params.get('job')
  const board = useAmbulanceBoard()
  const job = useAmbulanceJob(id)
  if (!id) {
    if (board.isPending) return <Loading label="Loading calls" />
    if (board.isError) return <ErrorCard title="We could not load the calls." body={board.error.message} />
    const calls = board.data.live.filter((j) => j.source === 'CALL')
    return (
      <>
        <nav className="text-sm"><Link to="/nurse/ambulance" className="font-semibold text-accent">← Control room</Link></nav>
        <Panel label="Which call?">
          <Title>Which call are you on?</Title>
          {calls.length ? <ul className="flex flex-col gap-2">{calls.map((j) => (
            <li key={j.id}><button type="button" onClick={() => setParams({ job: j.id })} className="flex w-full items-center gap-3 rounded-2xl bg-desk p-3 text-left">
              <span className="flex flex-1 flex-col"><span className="font-semibold">{j.complaint}</span><span className="sub text-[13px]">{j.reference} · {j.callerName ?? 'caller'} · {lagosTime(j.createdAt)}</span></span>
              {j.priority && <Pill tone={PRIORITY_TONE[j.priority]}>{j.priority}</Pill>}
            </button></li>
          ))}</ul> : <p className="sub text-sm">No open calls. Take a new call in the control room first.</p>}
        </Panel>
      </>
    )
  }
  return (
    <>
      <nav className="text-sm"><Link to="/nurse/ambulance" className="font-semibold text-accent">← Control room</Link></nav>
      {job.isPending && <Loading label="Loading the call" />}
      {job.isError && <ErrorCard title="We could not load this call." body={job.error.message} />}
      {job.data && <OnLine key={job.data.id} j={job.data} />}
      <Note tone="safe">This is free. Nobody asks the family for money before the van comes.</Note>
    </>
  )
}

export default CallInLive
