import { ErrorCard, Loading } from '@ilera/ui'
import { Panel, Title } from '@/components/ui'
import { shortDate } from '@/lib/format'
import { useRota, useSetShift } from '../../hooks/use-ambulance'
import type { Shift } from '../../types'

const LABEL = { DAY: 'Day', NIGHT: 'Night', OFF: 'Off' } as const

// The crew rota for the next 7 days. The admin sets it; Ìlera only stops a day shift straight after a night.
const RotaPanel = () => {
  const rota = useRota()
  const set = useSetShift()

  if (rota.isPending) return <Panel label="Crew rota"><Loading label="Loading the rota" /></Panel>
  if (rota.isError) return <Panel label="Crew rota"><ErrorCard title="We could not load the rota." body={rota.error.message} /></Panel>
  const r = rota.data

  return (
    <Panel label="Crew rota">
      <Title>Crew rota · next 7 days</Title>
      <p className="sub text-[13px]">Day {r.dayShift} · Night {r.nightShift}, Lagos time. A blank day is off.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr><th scope="col" className="py-2 pr-2 text-left font-semibold">Crew</th>{r.days.map((d) => <th key={d} scope="col" className="px-1 py-2 text-left font-semibold">{shortDate(d)}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {r.crew.map((c) => (
              <tr key={c.staffId}>
                <th scope="row" className="py-2 pr-2 text-left font-normal">{c.name}<span className="sub block text-xs">{c.van ?? 'No van'}</span></th>
                {r.days.map((d) => {
                  const v: Shift | 'OFF' = c.shifts[d] ?? 'OFF'
                  return (
                    <td key={d} className="px-1 py-2">
                      <select aria-label={`${c.name}, ${shortDate(d)}`} value={v} disabled={set.isPending}
                        onChange={(e) => set.mutate({ staffId: c.staffId, date: d, shift: e.target.value as Shift | 'OFF' })}
                        className={`h-9 w-full rounded-lg border border-line px-1.5 text-[13px] ${v === 'NIGHT' ? 'bg-indigo text-white' : v === 'DAY' ? 'bg-safe' : 'bg-white'}`}>
                        {(Object.keys(LABEL) as Array<keyof typeof LABEL>).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
                      </select>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {set.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{set.error.message}</p>}
    </Panel>
  )
}

export default RotaPanel
