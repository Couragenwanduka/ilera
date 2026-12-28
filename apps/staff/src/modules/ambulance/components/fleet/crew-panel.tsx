import { ErrorCard, Loading } from '@ilera/ui'
import { inputCls } from '@/components/styles'
import { Panel, Pill, Title } from '@/components/ui'
import { useCrew, useMoveCrew } from '../../hooks/use-ambulance'
import type { Van } from '../../types'

// Who rides in which van. A van on a job keeps its crew until the job ends.
const CrewPanel = ({ vans }: { vans: Van[] }) => {
  const crew = useCrew()
  const move = useMoveCrew()

  return (
    <Panel label="Crew">
      <Title>Crew</Title>
      {crew.isPending && <Loading label="Loading the crew" />}
      {crew.isError && <ErrorCard title="We could not load the crew." body={crew.error.message} />}
      {crew.data?.length === 0 && <p className="sub text-sm">No crew accounts yet.</p>}
      <ul className="flex flex-col divide-y divide-rule">
        {crew.data?.map((c) => (
          <li key={c.staffId} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-semibold">{c.name}</span>
              <span className="sub font-mono text-xs">{c.staffNumber}</span>
            </span>
            {c.onShiftNow ? <Pill tone="safe">On shift</Pill> : <Pill tone="muted">Off shift</Pill>}
            <select aria-label={`Van for ${c.name}`} className={`${inputCls} w-36`} value={c.vanId ?? ''} disabled={move.isPending}
              onChange={(e) => move.mutate({ staffId: c.staffId, ambulanceId: e.target.value || null })}>
              <option value="">No van</option>
              {vans.map((v) => <option key={v.id} value={v.id}>{v.callSign}{v.state === 'ON_JOB' ? ' · on a job' : ''}</option>)}
            </select>
          </li>
        ))}
      </ul>
      {move.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{move.error.message}</p>}
      <p className="sub text-[13px]">The control room can send any van with crew in it, on the rota or not.</p>
    </Panel>
  )
}

export default CrewPanel
