import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { Note, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { useAmbulanceBoard, useAmbulanceJob, useDestinations, useJobDestination } from '../../hooks/use-ambulance'

// A doctor follows a van on the way: what the crew sent, and where the patient should go.
const VanLinkLive = () => {
  const board = useAmbulanceBoard()
  const dests = useDestinations()
  const setDest = useJobDestination()
  const [picked, setPicked] = useState<string | null>(null)
  const live = board.data?.live.filter((j) => j.van) ?? []
  const id = picked ?? live[0]?.id ?? null
  const job = useAmbulanceJob(id)
  if (board.isPending) return <Loading label="Loading vans" />
  if (board.isError) return <ErrorCard title="We could not load the vans." body={board.error.message} />
  const j = job.data
  const vitals = j?.events.filter((e) => e.kind === 'VITALS') ?? []
  const last = vitals[vitals.length - 1]

  return (
    <>
      <nav className="text-sm"><Link to="/emergency" className="font-semibold text-indigo">← Emergency</Link></nav>
      {!live.length ? <p className="sub">No van is out on a job.</p> : (
        <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
          <Panel label="From the van">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Title>From the van</Title>
              <select aria-label="Job" className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold" value={id ?? ''} onChange={(e) => setPicked(e.target.value)}>
                {live.map((x) => <option key={x.id} value={x.id}>{x.van} · {x.reference} · {x.priority ?? 'not triaged'}</option>)}
              </select>
            </div>
            {job.isPending && <Loading label="Loading the job" />}
            {job.isError && <ErrorCard title="We could not load this job." body={job.error.message} />}
            {j && (
              <>
                <p className="text-[15px]"><span className="font-semibold">{j.patientName ?? j.patientDescription ?? 'Patient'}</span> · {j.complaint}</p>
                {j.allergies.length > 0 && <p className="text-sm font-semibold text-alarm">! Allergic to {j.allergies.join(', ')}</p>}
                {last ? (
                  <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {([['Pulse', last.pulse], ['BP', last.bpSys != null ? `${last.bpSys}/${last.bpDia ?? '–'}` : null], ['Oxygen', last.spo2 != null ? `${last.spo2}%` : null], ['Breaths', last.respRate]] as const).map(([l, v]) => (
                      <div key={l} className="rounded-2xl bg-desk p-3"><dt className="sub text-xs font-semibold">{l}</dt><dd className="font-mono text-2xl">{v ?? '–'}</dd></div>
                    ))}
                  </dl>
                ) : <p className="sub text-sm">No readings sent yet.</p>}
                <ol className="flex max-h-60 flex-col gap-1.5 overflow-y-auto border-l-2 border-mist pl-3">
                  {j.events.map((e) => <li key={e.id} className="text-sm"><span className="font-mono text-xs text-muted">{lagosTime(e.at)}</span> · {e.text}</li>)}
                </ol>
                <p className="sub text-[13px]">Video from the van and ECG strips are not connected yet. Call the crew for more.</p>
              </>
            )}
          </Panel>
          <Panel label="Where they go" className="self-start">
            <Title>Where they go</Title>
            {j && <p className="text-sm">Going to: <span className="font-semibold">{j.destination}</span></p>}
            {dests.isError && <Note tone="alarm">{dests.error.message}</Note>}
            {dests.data && j && (
              <div className="flex flex-col gap-2">
                <button type="button" aria-pressed={j.destination === dests.data.us} disabled={setDest.isPending} onClick={() => setDest.mutate({ id: j.id, destination: dests.data.us })}
                  className={`flex flex-col rounded-2xl p-3.5 text-left ${j.destination === dests.data.us ? 'bg-indigo text-white' : 'bg-desk'}`}>
                  <span className="font-semibold">{dests.data.us} (us)</span>
                  <span className="text-[13px] opacity-85">{dests.data.ourBeds.map((w) => `${w.ward} ${w.free} free`).join(' · ') || 'No ward beds listed'}</span>
                </button>
                {dests.data.others.filter((h) => h.active).map((h) => (
                  <button key={h.id} type="button" aria-pressed={j.destination === h.name} disabled={setDest.isPending} onClick={() => setDest.mutate({ id: j.id, destination: h.name })}
                    className={`flex flex-col rounded-2xl p-3.5 text-left ${j.destination === h.name ? 'bg-indigo text-white' : 'bg-desk'}`}>
                    <span className="font-semibold">{h.name}</span>
                    {h.offers && <span className="text-[13px] opacity-85">{h.offers}</span>}
                    {h.note && <span className="text-[13px] opacity-70">{h.note}</span>}
                    {h.phone && <span className="mt-1 font-mono text-[13px]">{h.phone}</span>}
                  </button>
                ))}
              </div>
            )}
            {setDest.isError && <Note tone="alarm">{setDest.error.message}</Note>}
            <Link to="/emergency" className={btn.secondary}>Back to emergency</Link>
          </Panel>
        </div>
      )}
    </>
  )
}

export default VanLinkLive
