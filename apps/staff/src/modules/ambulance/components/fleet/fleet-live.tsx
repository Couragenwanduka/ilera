import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { useAmbulanceBoard, useSetVanState } from '../../hooks/use-ambulance'
import { JOB_STATUS, VAN_STATE } from '../../lib/format'
import CrewPanel from './crew-panel'
import RotaPanel from './rota-panel'
import TripsPanel from './trips-panel'
import PricePanel from './price-panel'
import { useStaff } from '@/lib/session'

const VAN_TONE = { AVAILABLE: 'safe', ON_JOB: 'indigo', CLEANING: 'kola', OFF_ROAD: 'muted' } as const

// The vans, and taking one off the road for repairs. Real data.
const FleetLive = () => {
  const confirm = useConfirm()
  const board = useAmbulanceBoard()
  const role = useStaff()?.role
  const setState = useSetVanState()
  const [notes, setNotes] = useState<Record<string, string>>({})

  if (board.isPending) return <Loading label="Loading the vans" />
  if (board.isError) return <ErrorCard title="We could not load the vans." body={board.error.message} />
  const { vans, live, recent } = board.data
  const done = recent.filter((j) => j.status === 'CLOSED').length

  return (
    <>
      <PageHead kicker={`${vans.length} vans · ${live.length} live ${live.length === 1 ? 'job' : 'jobs'} · ${done} handed over in the last 12 hours`} title="Ambulances" />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel label="Vans">
          <Title>Vans</Title>
          <ul className="flex flex-col divide-y divide-rule">
            {vans.map((v) => (
              <li key={v.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-16 font-mono font-semibold">{v.callSign}</span>
                  <span className="flex flex-1 flex-col"><span className="text-sm">{v.crew.length ? v.crew.join(' and ') : 'No crew'}</span>{v.note && <span className="sub text-xs">{v.note}</span>}{v.jobReference && <span className="sub text-xs">On {v.jobReference}</span>}</span>
                  <Pill tone={VAN_TONE[v.state]}>{VAN_STATE[v.state]}</Pill>
                </div>
                {v.state === 'OFF_ROAD' && (
                  <button type="button" className={btn.small + ' self-start'} disabled={setState.isPending} onClick={() => setState.mutate({ id: v.id, state: 'AVAILABLE' })}>Back on the road</button>
                )}
                {(v.state === 'AVAILABLE' || v.state === 'CLEANING') && (
                  <form className="flex gap-2" onSubmit={async (e) => {
                    e.preventDefault()
                    if (await confirm({ title: `Take ${v.callSign} off the road?`, body: 'The control room cannot send it until you put it back.', yes: 'Take it off' })) {
                      setState.mutate({ id: v.id, state: 'OFF_ROAD', note: notes[v.id]?.trim() || undefined }, { onSuccess: () => setNotes({ ...notes, [v.id]: '' }) })
                    }
                  }}>
                    <input aria-label={`Why ${v.callSign} is off the road`} className={inputCls} value={notes[v.id] ?? ''} onChange={(e) => setNotes({ ...notes, [v.id]: e.target.value })} placeholder="Why, e.g. brakes being fixed" />
                    <button className={btn.small + ' h-auto whitespace-nowrap'} disabled={setState.isPending}>Off the road</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          {setState.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{setState.error.message}</p>}
          <p className="sub text-[13px]">A van on a job comes back only through the control room. The crew marks it ready after cleaning.</p>
        </Panel>
        <Panel label="Recent jobs" className="self-start">
          <Title>Last 12 hours</Title>
          {recent.length === 0 && <p className="sub text-sm">No jobs ended yet.</p>}
          <ul className="flex flex-col divide-y divide-rule text-sm">
            {recent.map((j) => <li key={j.id} className="flex gap-3 py-2"><span className="flex-1">{j.complaint}</span><span className="sub">{JOB_STATUS[j.status]}</span><span className="font-mono text-xs">{j.reference}</span></li>)}
          </ul>
          <Note>Ambulance fees and the call map are not live yet.</Note>
        </Panel>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <TripsPanel vans={vans} />
        <CrewPanel vans={vans} />
      </div>
      <div className="mt-5"><RotaPanel /></div>
      <div className="mt-5"><PricePanel canEdit={role === 'Admin'} /></div>
    </>
  )
}

export default FleetLive
