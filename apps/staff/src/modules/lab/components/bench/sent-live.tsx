import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, Panel, Pill } from '@/components/ui'
import { daysSince, lagosDay, lagosTime } from '@/lib/format'
import { useCorrectResult, useLabTests, useResult, useSentResults } from '../../hooks/use-lab'
import { FLAG, ORDER_STATUS } from '../../lib/format'
import type { LabOrder } from '../../types'
import { linesFrom } from '../../lib/lines'
import ResultForm from './result-form'

const when = (iso: string) => `${daysSince(iso) > 0 ? `${lagosDay(iso)} ` : ''}${lagosTime(iso)}`

/** One sent result: what was sent, and a correction if something was wrong. */
const SentResult = ({ order }: { order: LabOrder }) => {
  const result = useResult(order.resultId)
  const tests = useLabTests()
  const correct = useCorrectResult()
  const [fixing, setFixing] = useState(false)
  const [done, setDone] = useState(false)
  if (result.isPending) return <Loading label="Opening the result" />
  if (result.isError) return <ErrorCard title="We could not open this result." body={result.error.message} />
  const r = result.data
  return (
    <Panel label={`Sent ${order.testName} for ${order.patient.name}`} className="self-start">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-xl font-bold">{order.testName}</h2>
        <p className="sub text-sm">{order.patient.name} · <span className="font-mono">{order.reference}</span> · sent {when(r.reportedAt)}{r.reportedBy ? ` by ${r.reportedBy}` : ''}</p>
      </div>
      {done && <Note tone="safe">✓ Correction sent to {order.orderedBy}. The old result is kept with your reason.</Note>}
      {!fixing ? (
        <>
          <ul className="flex flex-col gap-1.5">
            {r.values.map((v) => (
              <li key={v.label} className="flex items-center justify-between gap-3 rounded-xl bg-desk px-3.5 py-2.5 text-[15px]">
                <span>{v.label}: <span className="font-mono">{v.value}{v.unit ? ` ${v.unit}` : ''}</span>{v.range && <span className="sub text-[13px]"> · range {v.range}</span>}</span>
                <Pill tone={FLAG[v.flag].tone}>{FLAG[v.flag].text}</Pill>
              </li>
            ))}
          </ul>
          {r.corrections.length > 0 && <p className="sub text-[13px]">Corrected {r.corrections.length} {r.corrections.length === 1 ? 'time' : 'times'} already.</p>}
          <button type="button" className={`${btn.secondary} self-start`} onClick={() => { setFixing(true); setDone(false); correct.reset() }}>Correct this result</button>
        </>
      ) : (
        <>
          <Note>Change what was wrong and say why. {r.signedAt ? `${order.orderedBy} signed it, so they sign it again before the patient sees it.` : ''}</Note>
          <ResultForm order={order} test={tests.data?.find((t) => t.code === order.testCode)} sending={correct.isPending} error={correct.error}
            correcting={{ lines: linesFrom(r.values), summary: r.summary }}
            onSend={(report, reason) => correct.mutate({ id: r.id, reason: reason ?? '', report }, { onSuccess: () => { setFixing(false); setDone(true) } })} />
          <button type="button" className={`${btn.small} self-start`} onClick={() => setFixing(false)}>Cancel</button>
        </>
      )}
    </Panel>
  )
}

// What the lab sent in the last three days, newest first, so a wrong result can be corrected.
const SentLive = () => {
  const sent = useSentResults()
  const [picked, setPicked] = useState<string | null>(null)
  if (sent.isPending) return <Loading label="Loading sent results" />
  if (sent.isError) return <ErrorCard title="We could not load the sent results." body={sent.error.message} />
  const order = sent.data.find((o) => o.id === picked) ?? sent.data[0]
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
      <ul className="flex flex-col gap-2" aria-label="Sent results">
        {sent.data.length === 0 && <li className="panel sub p-4 text-sm">Nothing sent in the last three days.</li>}
        {sent.data.map((o) => (
          <li key={o.id}>
            <button type="button" aria-pressed={order?.id === o.id} onClick={() => setPicked(o.id)}
              className={`panel flex w-full items-center gap-3 p-4 text-left ${order?.id === o.id ? 'ring-2 ring-accent' : ''}`}>
              <span className="flex flex-1 flex-col">
                <span className="font-semibold">{o.testName} · {o.patient.name}</span>
                <span className="sub text-[13px]"><span className="font-mono">{o.reference}</span> · {o.orderedBy}</span>
              </span>
              <Pill tone={ORDER_STATUS[o.status].tone}>{o.status === 'SIGNED' ? '✓ Signed' : 'With the doctor'}</Pill>
            </button>
          </li>
        ))}
      </ul>
      {order && <SentResult key={order.id} order={order} />}
    </div>
  )
}

export default SentLive
