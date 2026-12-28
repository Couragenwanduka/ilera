import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import JobDetail from './job-detail'
import { PRIORITY_TEXT, PRIORITY_TONE } from '../../lib/priority'
import { useAmbulanceBoard, useNewCall } from '../../hooks/use-ambulance'
import CrewAlerts from '../crew-alerts'
import { JOB_STATUS, VAN_STATE } from '../../lib/format'
import type { JobPriority } from '../../types'
import { minutesBetween } from '@/lib/format'

const VAN_TONE = { AVAILABLE: 'safe', ON_JOB: 'indigo', CLEANING: 'kola', OFF_ROAD: 'muted' } as const

// The control room: vans, live jobs, and taking a call. Real data, refreshed every 10 seconds.
const DispatchLive = () => {
  const board = useAmbulanceBoard()
  const newCall = useNewCall()
  const [picked, setPicked] = useState<string | null>(null)
  const [taking, setTaking] = useState(false)
  const [form, setForm] = useState({ priority: '' as JobPriority | '', complaint: '', patientDescription: '', callerName: '', callerPhone: '', locationText: '' })
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  if (board.isPending) return <Loading label="Loading the control room" />
  if (board.isError) return <ErrorCard title="We could not load the control room." body={board.error.message} />
  const { vans, live, recent } = board.data
  // A van can go only with crew in it, as the fleet page says.
  const free = vans.filter((v) => v.state === 'AVAILABLE' && v.crew.length > 0)
  const selected = picked ?? live[0]?.id ?? null
  const canSave = !!form.priority && form.complaint.trim() && form.locationText.trim()

  return (
    <>
      <PageHead kicker={`Ambulances · ${live.length} live ${live.length === 1 ? 'job' : 'jobs'} · ${free.length} ${free.length === 1 ? 'van' : 'vans'} free`} title="Control room"
        right={<button type="button" className={btn.alarm} onClick={() => setTaking(!taking)}>{taking ? 'Close the call form' : 'Take a call'}</button>} />
      <CrewAlerts />
      {taking && (
        <Panel label="New call">
          <Title>New call</Title>
          <form className="grid gap-3 md:grid-cols-2" onSubmit={(e) => {
            e.preventDefault()
            if (!canSave || !form.priority) return
            newCall.mutate({ ...form, priority: form.priority }, { onSuccess: (j) => { setPicked(j.id); setTaking(false); setForm({ priority: '', complaint: '', patientDescription: '', callerName: '', callerPhone: '', locationText: '' }) } })
          }}>
            <div role="radiogroup" aria-label="How urgent" className="flex flex-wrap gap-2 md:col-span-2">
              {(['RED', 'AMBER', 'GREEN'] as JobPriority[]).map((p) => (
                <button key={p} type="button" role="radio" aria-checked={form.priority === p} onClick={() => setForm({ ...form, priority: p })}
                  className={`h-10 rounded-xl px-3 text-sm font-semibold ${form.priority === p ? 'bg-ink text-white' : 'border border-line bg-white'}`}>{PRIORITY_TEXT[p]}</button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">What is happening<input className={inputCls} value={form.complaint} onChange={set('complaint')} placeholder="e.g. Chest pain to the left arm" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Who <span className="sub font-normal">if the name is not known</span><input className={inputCls} value={form.patientDescription} onChange={set('patientDescription')} placeholder="e.g. Man, about 70" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Caller<input className={inputCls} value={form.callerName} onChange={set('callerName')} placeholder="e.g. Bola, his daughter" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Caller's phone<input className={inputCls} inputMode="tel" value={form.callerPhone} onChange={set('callerPhone')} placeholder="0803 000 0000" /></label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold md:col-span-2">Where, with a landmark<input className={inputCls} value={form.locationText} onChange={set('locationText')} placeholder="e.g. Blue gate, opposite the filling station, Zik Avenue" /></label>
            {newCall.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A] md:col-span-2"><span className="font-bold">! </span>{newCall.error.message}</p>}
            <button className={btn.primary + ' md:col-span-2'} disabled={!canSave || newCall.isPending}>{newCall.isPending ? 'Saving…' : 'Save the call, then send a van'}</button>
          </form>
        </Panel>
      )}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Live jobs">
            <Title>Live jobs</Title>
            {live.length === 0 && <p className="sub text-sm">No live jobs.</p>}
            <ul className="flex flex-col gap-1.5">
              {live.map((j) => (
                <li key={j.id}>
                  <button type="button" aria-pressed={selected === j.id} onClick={() => setPicked(j.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${selected === j.id ? 'bg-accent-soft' : 'hover:bg-desk'}`}>
                    <span className={`w-1 self-stretch rounded-full ${j.priority === 'RED' ? 'bg-alarm' : j.priority === 'AMBER' ? 'bg-[#E0A33A]' : j.priority === 'GREEN' ? 'bg-[#2E8B57]' : 'bg-line'}`} />
                    <span className="flex flex-1 flex-col">
                      <span className="font-semibold">{j.complaint}</span>
                      <span className="sub text-[13px]">{j.patientName ?? j.patientDescription ?? j.callerName ?? 'Unknown'} · {JOB_STATUS[j.status]}{j.van ? ` · ${j.van}` : ''}</span>
                    </span>
                    {j.priority ? <Pill tone={PRIORITY_TONE[j.priority]}>{j.priority}</Pill> : <Pill tone="kola">Triage</Pill>}
                    <span className="w-12 text-right font-mono text-[13px]">{minutesBetween(j.createdAt)} min</span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel label="Vans">
            <Title>Vans</Title>
            <ul className="flex flex-col divide-y divide-rule">
              {vans.map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-16 font-mono font-semibold">{v.callSign}</span>
                  <span className="flex flex-1 flex-col"><span className="text-sm">{v.crew.length ? v.crew.join(' and ') : 'No crew'}</span>{(v.note || v.jobReference) && <span className="sub text-xs">{v.jobReference ?? v.note}</span>}</span>
                  <Pill tone={VAN_TONE[v.state]}>{VAN_STATE[v.state]}</Pill>
                </li>
              ))}
            </ul>
          </Panel>
          {recent.length > 0 && (
            <Panel label="Ended in the last 12 hours">
              <Title>Ended in the last 12 hours</Title>
              <ul className="flex flex-col gap-1">
                {recent.map((j) => (
                  <li key={j.id}><button type="button" onClick={() => setPicked(j.id)} className="flex w-full gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-desk"><span className="flex-1">{j.complaint}</span><span className="sub">{JOB_STATUS[j.status]}</span><span className="font-mono text-xs">{j.reference}</span></button></li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel label="The job" className="self-start">
          {selected ? <JobDetail key={selected} id={selected} freeVans={free} /> : <p className="sub text-sm">Pick a job, or take a call.</p>}
        </Panel>
      </div>
      <Note tone="safe">This is free. Nobody asks the family for money before the van comes.</Note>
    </>
  )
}

export default DispatchLive
