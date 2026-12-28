import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { PageHead, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { isLive } from '@/lib/config'
import { useMedOrders, useMyAdmissions, useStopMed } from '../../hooks/use-ward'
import OrderForm from './order-form'

const Orders = ({ admissionId }: { admissionId: string }) => {
  const confirm = useConfirm()
  const orders = useMedOrders(admissionId)
  const stop = useStopMed()
  if (orders.isPending) return <Loading label="Loading medicines" />
  if (orders.isError) return <ErrorCard title="We could not load the medicines." body={orders.error.message} />
  const active = orders.data.filter((o) => !o.stoppedAt)
  return (
    <>
      {active.length === 0 && <p className="sub text-sm">No ward medicines ordered.</p>}
      <ul className="flex flex-col divide-y divide-rule">
        {active.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
            <span className="flex flex-1 flex-col">
              <span className="font-semibold">{o.medicine} · <span className="font-mono">{o.dose}</span> · {o.route}</span>
              <span className="sub text-sm">{o.prn ? `As needed: at least ${o.prnEveryHours} h apart, at most ${o.prnMaxADay} in 24 h` : o.times.join(', ')} · {o.unitsPerDose} per dose · {o.orderedBy}</span>
            </span>
            <button type="button" className={btn.small} disabled={stop.isPending} onClick={async () => {
              if (await confirm({ title: `Stop ${o.medicine}?`, body: 'Nurses will no longer see it on the round.', yes: 'Stop it' })) stop.mutate(o.id)
            }}>Stop</button>
          </li>
        ))}
      </ul>
      {stop.isError && <p role="alert" className="text-sm text-alarm">! {stop.error.message}</p>}
    </>
  )
}

// Ward medicines for the doctor's own patients on a ward: fixed times or as needed.
const WardMedsLive = () => {
  const mine = useMyAdmissions()
  const [picked, setPicked] = useState<string | null>(null)
  const onWard = mine.data?.filter((a) => a.status === 'ADMITTED') ?? []
  const stay = onWard.find((a) => a.id === picked) ?? onWard[0]
  if (mine.isPending) return <Loading label="Loading your patients" />
  if (mine.isError) return <ErrorCard title="We could not load your patients." body={mine.error.message} />
  if (!stay) return <p className="panel sub p-4 text-sm">None of your patients are on a ward.</p>
  return (
    <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Your patients on the wards">
        {onWard.map((a) => (
          <button key={a.id} type="button" aria-pressed={a.id === stay.id} onClick={() => setPicked(a.id)}
            className={`h-10 rounded-xl px-3 text-sm font-semibold ${a.id === stay.id ? 'bg-indigo text-white' : 'border border-line bg-white'}`}>
            {a.patient.name} · {a.ward}{a.bed ? `, ${a.bed}` : ''}
          </button>
        ))}
      </div>
      {stay.patient.allergies.length > 0 && <p className="font-semibold text-alarm">! {stay.patient.name} is allergic to {stay.patient.allergies.join(', ')}</p>}
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel label="Ordered"><Title>Ordered</Title><Orders key={stay.id} admissionId={stay.id} /></Panel>
        <Panel label="Order a medicine"><Title>Order a medicine</Title><OrderForm key={stay.id} admissionId={stay.id} /></Panel>
      </div>
    </>
  )
}

const WardMedsPage = () => (
  <>
    <PageHead kicker="Your patients on the wards" title="Ward medicines" />
    {isLive ? <WardMedsLive /> : <p className="panel sub p-4 text-sm">This screen works with the live API only.</p>}
  </>
)

export default WardMedsPage
