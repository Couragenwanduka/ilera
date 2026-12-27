import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Pill } from '@/components/ui'
import { daysSince, lagosDay, lagosTime } from '@/lib/format'
import { ORDER_STATUS } from '../../lib/format'
import type { LabOrder, LabTest, Report } from '../../types'
import ResultForm from './result-form'

type Props = {
  orders: LabOrder[]
  tests: LabTest[]
  collecting: boolean
  sending: boolean
  error: Error | null
  onCollect: (id: string) => void
  onSend: (id: string, report: Report, done: () => void) => void
  reset: () => void
}

const GENDER = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', UNKNOWN: '' } as const
const when = (iso: string) => `${daysSince(iso) > 0 ? `${lagosDay(iso)} ` : ''}${lagosTime(iso)}`

// The lab bench: every open order, urgent first, then oldest. Pick one, take the sample, write the result.
const BenchView = ({ orders, tests, collecting, sending, error, onCollect, onSend, reset }: Props) => {
  const [picked, setPicked] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const order = orders.find((o) => o.id === picked) ?? orders[0]
  const urgent = orders.filter((o) => o.priority === 'URGENT').length

  return (
    <>
      <PageHead kicker="Lab" title="Bench" right={<p className="sub text-sm">{orders.length} open{urgent > 0 ? ` · ${urgent} urgent` : ''} · urgent first, then oldest</p>} />
      {sent && <Note tone="safe">✓ {sent}</Note>}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <ul className="flex flex-col gap-2" aria-label="Open orders">
          {orders.length === 0 && <li className="panel sub p-4 text-sm">Nothing is waiting. New orders show here as doctors make them.</li>}
          {orders.map((o) => (
            <li key={o.id}>
              <button type="button" aria-pressed={order?.id === o.id} onClick={() => { setPicked(o.id); setSent(null); reset() }}
                className={`panel flex w-full items-center gap-3 p-4 text-left ${order?.id === o.id ? 'ring-2 ring-accent' : ''}`}>
                <span className="flex flex-1 flex-col">
                  <span className="font-semibold">{o.testName} · {o.patient.name}</span>
                  <span className="sub text-[13px]"><span className="font-mono">{o.reference}</span> · {o.orderedBy} · {when(o.orderedAt)}</span>
                </span>
                {o.priority === 'URGENT' && <Pill tone="alarm">! Urgent</Pill>}
                <Pill tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].text}</Pill>
              </button>
            </li>
          ))}
        </ul>
        {order && (
          <Panel label={`${order.testName} for ${order.patient.name}`} className="self-start">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-xl font-bold">{order.testName}</h2>
                <p className="sub text-sm">
                  {order.patient.name} · <span className="font-mono">{order.patient.hospitalNumber}</span>
                  {order.patient.age != null && ` · ${order.patient.age}`}{GENDER[order.patient.gender] && ` · ${GENDER[order.patient.gender]}`}
                </p>
                <p className="sub text-sm">Tube <span className="font-mono font-semibold">{order.reference}</span> · ordered by {order.orderedBy} at {when(order.orderedAt)}</p>
              </div>
              {order.priority === 'URGENT' && <Pill tone="alarm">! Urgent</Pill>}
            </div>
            {order.note && <Note>From the doctor: {order.note}</Note>}
            {order.status === 'ORDERED' && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-mist/60 p-3.5">
                <p className="flex-1 text-sm">No sample yet. Mark it when the sample is taken, so the ward knows.</p>
                <button type="button" className={btn.secondary} disabled={collecting} onClick={() => onCollect(order.id)}>{collecting ? 'Saving…' : 'Sample taken'}</button>
              </div>
            )}
            <ResultForm key={order.id} order={order} test={tests.find((t) => t.code === order.testCode)} sending={sending} error={error}
              onSend={(report) => onSend(order.id, report, () => { setSent(`${order.testName} for ${order.patient.name} sent to ${order.orderedBy}.`); setPicked(null) })} />
          </Panel>
        )}
      </div>
    </>
  )
}

export default BenchView
