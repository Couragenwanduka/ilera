import { ErrorCard, Loading } from '@ilera/ui'
import { Panel, Title } from '@/components/ui'
import { shortDate } from '@/lib/format'
import { useOnCall, useSetOnCall } from '../../hooks/use-admin'
import Select from '@/components/select'

// Who is on call each night. Stepping up in an emergency turns to them when no doctor is working.
const OnCallPanel = () => {
  const rota = useOnCall()
  const set = useSetOnCall()

  if (rota.isPending) return <Panel label="On call at night"><Loading label="Loading the on-call list" /></Panel>
  if (rota.isError) return <Panel label="On call at night"><ErrorCard title="We could not load the on-call list." body={rota.error.message} /></Panel>
  const r = rota.data

  return (
    <Panel label="On call at night">
      <Title>On call at night</Title>
      <p className="sub text-[13px]">Each night runs {r.hours}, Lagos time. When an emergency page goes unanswered and no doctor is working, Ìlera pages the doctor on call.</p>
      <ul className="flex flex-col divide-y divide-rule">
        {r.nights.map((n) => (
          <li key={n.date} className="flex flex-wrap items-center gap-3 py-2">
            <span className="w-28 text-sm font-semibold">{shortDate(n.date)}</span>
            <Select aria-label={`On call, ${shortDate(n.date)}`} className="flex-1" disabled={set.isPending}
              value={n.doctors[0]?.id ?? ''} onChange={(v) => set.mutate({ date: n.date, doctorIds: v ? [v] : [] })}
              options={[{ value: '', label: 'Nobody on call' }, ...r.doctors.map((d) => ({ value: d.id, label: `${d.name}${d.specialization ? ` · ${d.specialization}` : ''}` }))]} />
          </li>
        ))}
      </ul>
      {set.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{set.error.message}</p>}
    </Panel>
  )
}

export default OnCallPanel
