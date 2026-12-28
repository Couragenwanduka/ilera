import JobRoute from '../job-route'
import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useCrewAction, useCrewVideo, useCrewHandover, useCrewLeaving, useCrewMe, useCrewOnScene, useCrewVanReady, useCrewVitals } from '../../hooks/use-ambulance'
import { JOB_STATUS } from '../../lib/format'
import type { AmbulanceJob } from '../../types'
import { lagosTime, minutesBetween } from '@/lib/format'


/** Live video to the control-room nurse on this job. Nothing is recorded. */
const VideoButton = () => {
  const navigate = useNavigate()
  const video = useCrewVideo()
  return (
    <div className="flex flex-col gap-1.5">
      <button type="button" className="h-12 rounded-xl border border-[#2EC4A6] font-semibold text-[#2EC4A6] disabled:opacity-50" disabled={video.isPending}
        onClick={() => video.mutate(undefined, { onSuccess: (c) => navigate(`/crew/call/${c.id}`) })}>Video the control room</button>
      {video.isError && <p className="text-sm text-[#FFB4A8]">! {video.error.message}</p>}
    </div>
  )
}

const card = 'rounded-2xl bg-[#18233A] p-4'
const field = 'h-12 w-full rounded-xl border border-[#2C3A52] bg-[#0E1624] px-3 text-base text-white placeholder:text-[#7F93AE] focus:border-[#2EC4A6] focus:outline-none'
const big = 'h-14 w-full rounded-2xl bg-[#2EC4A6] text-base font-semibold text-[#0E1624] disabled:opacity-50'
// Words for the log only. What to do is the crew's training, not this list.
const QUICK = ['CPR started', 'Shock given', 'Oxygen given', 'Bleeding controlled', 'Splint on', 'IV line in']

const Failed = ({ error }: { error: Error | null }) =>
  error ? <p role="alert" className="rounded-xl bg-[#3A1416] p-3 text-sm"><span className="font-bold">! </span>{error.message}</p> : null

const num = (s: string) => (s.trim() === '' ? undefined : Number(s))

/** What the handover says before the crew edits it: the log, in order. */
const draft = (j: AmbulanceJob) => {
  const acts = j.events.filter((e) => e.kind === 'ACTION').map((e) => `${lagosTime(e.at)} ${e.text}`)
  const last = [...j.events].reverse().find((e) => e.kind === 'VITALS')
  return { mechanism: j.complaint, injuries: '', signs: last ? `${last.text} (${lagosTime(last.at)})` : '', treatment: acts.join('; ') }
}

const Job = ({ j }: { j: AmbulanceJob }) => {
  const onScene = useCrewOnScene()
  const leaving = useCrewLeaving()
  const action = useCrewAction()
  const vitals = useCrewVitals()
  const handover = useCrewHandover()
  const [other, setOther] = useState('')
  const [v, setV] = useState({ pulse: '', bpSys: '', bpDia: '', spo2: '', respRate: '' })
  const [h, setH] = useState<ReturnType<typeof draft> | null>(null)
  const who = j.patientName ?? j.patientDescription ?? 'Not known yet'
  const working = j.status === 'ON_SCENE' || j.status === 'TRANSPORTING'
  const hv = h ?? draft(j)

  return (
    <>
      <section className="flex flex-col gap-1">
        <p className="text-[13px] text-[#C8D2E2]">{j.reference} · {minutesBetween(j.createdAt)} min since the call</p>
        <h1 className="font-display text-2xl leading-tight font-bold" aria-live="polite">{JOB_STATUS[j.status]}</h1>
        {j.priority && <span className={`self-start rounded px-1.5 py-0.5 font-mono text-xs font-medium ${j.priority === 'RED' ? 'bg-[#FF5A4E]' : j.priority === 'AMBER' ? 'bg-[#E0A33A] text-[#3A2600]' : 'bg-[#2E8B57]'}`}>{j.priority}</span>}
      </section>
      <p className="rounded-2xl bg-[#3A1416] p-3.5 text-[15px]">{j.complaint}</p>
      <div className={card}>
        <p className="text-xs font-semibold text-[#7F93AE]">Where</p>
        <p className="text-[15px]">{j.locationText}</p>
        <JobRoute job={j} dark />
      </div>
      <VideoButton />
      <div className={card}>
        <p className="text-xs font-semibold text-[#7F93AE]">Patient</p>
        <p className="text-[15px]">{who}{j.hospitalNumber ? ` · ${j.hospitalNumber}` : ''}</p>
        {j.allergies.length > 0 && <p className="text-sm font-semibold text-[#FFB4A8]">! Allergic to {j.allergies.join(', ')}</p>}
        {j.callerName && <p className="text-sm text-[#C8D2E2]">Caller: {j.callerName}{j.callerPhone && <> · <a className="font-mono font-semibold text-[#2EC4A6]" href={`tel:${j.callerPhone}`}>{j.callerPhone}</a></>}</p>}
        <p className="text-sm text-[#C8D2E2]">Going to: {j.destination}</p>
      </div>

      {j.status === 'DISPATCHED' && <button type="button" className={big} disabled={onScene.isPending} onClick={() => onScene.mutate()}>We are with the patient</button>}
      {j.status === 'ON_SCENE' && <button type="button" className={big} disabled={leaving.isPending} onClick={() => leaving.mutate()}>Leaving for {j.destination === 'This hospital' ? 'the hospital' : j.destination}</button>}
      <Failed error={onScene.error ?? leaving.error} />

      {working && (
        <>
          <p className="text-sm text-[#C8D2E2]">Tap as you go. The time is written for you.</p>
          <div className="grid grid-cols-2 gap-2">
            {QUICK.map((q) => (
              <button key={q} type="button" disabled={action.isPending} onClick={() => action.mutate(q)}
                className="flex h-16 items-center rounded-2xl border border-[#2C3A52] bg-[#18233A] px-3.5 text-left font-semibold">{q}</button>
            ))}
          </div>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (other.trim()) action.mutate(other.trim(), { onSuccess: () => setOther('') }) }}>
            <input aria-label="Something else" className={field} value={other} onChange={(e) => setOther(e.target.value)} placeholder="Something else, e.g. a medicine and dose" />
            <button className="h-12 rounded-xl bg-white px-4 font-semibold text-[#0E1624]" disabled={!other.trim() || action.isPending}>Log</button>
          </form>
          <form className={`${card} flex flex-col gap-2`} onSubmit={(e) => {
            e.preventDefault()
            vitals.mutate({ pulse: num(v.pulse), bpSys: num(v.bpSys), bpDia: num(v.bpDia), spo2: num(v.spo2), respRate: num(v.respRate) }, { onSuccess: () => setV({ pulse: '', bpSys: '', bpDia: '', spo2: '', respRate: '' }) })
          }}>
            <p className="text-xs font-semibold text-[#7F93AE]">Readings</p>
            <div className="grid grid-cols-3 gap-2">
              {([['pulse', 'Pulse'], ['bpSys', 'BP top'], ['bpDia', 'BP bottom'], ['spo2', 'Oxygen %'], ['respRate', 'Breaths']] as const).map(([k, l]) => (
                <label key={k} className="flex flex-col gap-1 text-xs text-[#C8D2E2]">{l}<input inputMode="numeric" className={field} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, '') })} /></label>
              ))}
            </div>
            <button className="h-12 rounded-xl bg-white font-semibold text-[#0E1624] disabled:opacity-50" disabled={vitals.isPending || Object.values(v).every((x) => !x)}>Send readings</button>
          </form>
          <Failed error={action.error ?? vitals.error} />
        </>
      )}

      {j.status === 'TRANSPORTING' && (
        <form className={`${card} flex flex-col gap-2`} onSubmit={(e) => { e.preventDefault(); handover.mutate(hv) }}>
          <p className="text-xs font-semibold text-[#7F93AE]">Handover · made from what you logged. Check it, then read it out at the door.</p>
          {([['mechanism', 'What happened'], ['injuries', 'Injuries (write "none seen" if none)'], ['signs', 'Signs'], ['treatment', 'Treatment']] as const).map(([k, l]) => (
            <label key={k} className="flex flex-col gap-1 text-sm">{l}
              <textarea rows={2} className={field + ' h-auto py-2'} value={hv[k]} onChange={(e) => setH({ ...hv, [k]: e.target.value })} />
            </label>
          ))}
          <button className={big} disabled={handover.isPending || Object.values(hv).some((x) => !x.trim())}>At the door · hand over</button>
          <Failed error={handover.error} />
        </form>
      )}
      {j.status === 'AT_HOSPITAL' && <p className="rounded-2xl border-[1.5px] border-[#2EC4A6] p-4 text-[15px] text-[#2EC4A6]" role="status">Handover sent. Waiting for a nurse or doctor at the door to accept it.</p>}

      <div className={card}>
        <p className="text-xs font-semibold text-[#7F93AE]">Logged</p>
        <ol className="flex flex-col gap-1">
          {j.events.map((e) => <li key={e.id} className="flex gap-3 text-sm"><span className="w-11 flex-none font-mono text-xs text-[#7F93AE]">{lagosTime(e.at)}</span><span>{e.text}</span></li>)}
        </ol>
      </div>
    </>
  )
}

// The van phone, with real data. It refreshes every 10 seconds.
const CrewLive = () => {
  const me = useCrewMe()
  const ready = useCrewVanReady()
  if (me.isPending) return <Loading label="Loading your van" />
  if (me.isError) return <ErrorCard title="We could not load your van." body={me.error.message} />
  const { van, job } = me.data
  return (
    <>
      <p className="text-[13px] text-[#C8D2E2]">{van.callSign}{van.crew.length ? ` · ${van.crew.join(' and ')}` : ''}</p>
      {job ? <Job key={job.id} j={job} /> : (
        <section className="flex flex-col gap-3">
          <h1 className="font-display text-2xl font-bold">{van.state === 'CLEANING' ? 'Clean the van' : van.state === 'OFF_ROAD' ? 'Off the road' : 'No job now'}</h1>
          {van.state === 'CLEANING' && <button type="button" className={big} disabled={ready.isPending} onClick={() => ready.mutate()}>The van is clean and ready</button>}
          {van.state === 'OFF_ROAD' && <p className={card}>{van.note ?? 'The admin took this van off the road.'}</p>}
          {van.state === 'AVAILABLE' && <p className="text-[15px] text-[#C8D2E2]">The control room sends jobs here. This screen updates on its own.</p>}
          <Failed error={ready.error} />
        </section>
      )}
    </>
  )
}

export default CrewLive
