import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { useCriticalSeen, useResult, useResultsToReview, useSignResult } from '../../hooks/use-lab'
import { FLAG } from '../../lib/format'
import type { Correction, LabResult, LabValue } from '../../types'
import { lagosDay, lagosTime } from '@/lib/format'

/** Earlier readings of the same value, oldest on the left. The lab's range is printed, not drawn. */
const Trend = ({ v }: { v: LabValue }) => {
  const max = Math.max(...v.history.map((p) => p.value)) * 1.15
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sub text-xs font-semibold">{v.label}, last {v.history.length} tests{v.range ? ` · lab range ${v.range}` : ''}</figcaption>
      <div className="flex h-24 items-end gap-4 border-b border-rule px-2">
        {v.history.map((p, i) => (
          <span key={p.at} className="flex flex-1 flex-col items-center justify-end gap-1" style={{ height: '100%' }}>
            <span className="font-mono text-xs">{p.value}</span>
            <span className={`w-full max-w-12 rounded-t-md ${i === v.history.length - 1 && v.flag !== 'NORMAL' ? 'bg-kola' : 'bg-indigo'}`} style={{ height: `${(p.value / max) * 80}%` }} />
            <span className="sub text-[11px]">{lagosDay(p.at)}</span>
          </span>
        ))}
      </div>
    </figure>
  )
}

const first = (name: string) => name.split(' ')[0]

/** What the lab sent before, and why it changed. Kept as it was. */
const Corrections = ({ list }: { list: Correction[] }) => (
  <section aria-label="Corrections" className="flex flex-col gap-2.5">
    <Title>Corrected by the lab</Title>
    {list.map((c) => (
      <div key={c.at} className="flex flex-col gap-1.5 rounded-2xl border-[1.5px] border-line p-3.5">
        <p className="text-sm"><span className="font-semibold">{lagosDay(c.at)} {lagosTime(c.at)}{c.by ? ` · ${c.by}` : ''}</span> · {c.reason}</p>
        {c.wasSigned && <p className="sub text-[13px]">It had been signed{c.wasSignedBy ? ` by ${c.wasSignedBy}` : ''}. The correction took the sign-off back.</p>}
        <p className="sub text-xs font-semibold">Before the correction</p>
        <ul className="flex flex-col gap-0.5 text-sm">
          {c.oldValues.map((v) => (
            <li key={v.label} className="sub"><s>{v.label}: {v.value}{v.unit ? ` ${v.unit}` : ''}</s> · {FLAG[v.flag].text}{v.range ? ` · lab range ${v.range}` : ''}</li>
          ))}
        </ul>
        {c.oldSummary && <p className="sub text-[13px]">Lab note then: {c.oldSummary}</p>}
      </div>
    ))}
  </section>
)

const ResultPanel = ({ r, onSigned }: { r: LabResult; onSigned: (id: string) => void }) => {
  const confirm = useConfirm()
  const sign = useSignResult()
  const seen = useCriticalSeen()
  const [message, setMessage] = useState(r.patientMessage ?? '')
  const p = r.order.patient
  const signed = !!r.signedAt
  const lastFix = r.corrections[r.corrections.length - 1]
  return (
    <Panel label={r.order.testName}>
      <Title>{r.order.testName}</Title>
      <p className="sub text-sm">{p.name} · <span className="font-mono">{p.hospitalNumber}</span> · <span className="font-mono">{r.order.reference}</span> · reported {lagosDay(r.reportedAt)} {lagosTime(r.reportedAt)}{r.reportedBy ? ` by ${r.reportedBy}` : ''}</p>
      {r.worstFlag === 'CRITICAL' && !r.criticalSeenAt && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-alarm-soft p-3.5">
          <p className="flex-1 text-[15px]"><span className="font-bold">! Critical value.</span> Act on it now. Marking it seen stops the alert on your screens; it doesn't sign the result.</p>
          <button type="button" className={btn.secondary} disabled={seen.isPending} onClick={() => seen.mutate(r.id)}>{seen.isPending ? 'Saving…' : "I've seen it"}</button>
        </div>
      )}
      {r.worstFlag === 'CRITICAL' && r.criticalSeenAt && <p className="sub text-[13px]">Critical value seen{r.criticalSeenBy ? ` by ${r.criticalSeenBy}` : ''} at {lagosTime(r.criticalSeenAt)}.</p>}
      {seen.isError && <Note tone="alarm">{seen.error.message}</Note>}
      {lastFix && !signed && <Note tone="kola">The lab corrected this result on {lagosDay(lastFix.at)} at {lagosTime(lastFix.at)}: {lastFix.reason}.{lastFix.wasSigned ? ` ${first(p.name)} no longer sees it until you sign it again.` : ''}</Note>}
      <dl className="grid gap-2.5 sm:grid-cols-3">
        {r.values.map((v) => (
          <div key={v.label} className={`rounded-2xl p-3.5 ${v.flag === 'CRITICAL' ? 'bg-alarm-soft' : v.flag === 'NORMAL' ? 'bg-desk' : 'bg-[#FCE9DC]'}`}>
            <dt className="sub flex justify-between text-xs font-semibold">{v.label}<span>{FLAG[v.flag].text}</span></dt>
            <dd className="font-mono text-2xl">{v.value}{v.unit && <span className="text-sm"> {v.unit}</span>}</dd>
            {v.range && <dd className="sub text-xs">Lab range: {v.range}</dd>}
          </div>
        ))}
      </dl>
      {r.values.filter((v) => v.history.length > 1).map((v) => <Trend key={v.label} v={v} />)}
      {r.summary && <p className="rounded-xl bg-desk px-3.5 py-2.5 text-[15px]"><span className="sub text-xs font-semibold">From the lab · </span>{r.summary}</p>}
      {r.corrections.length > 0 && <Corrections list={r.corrections} />}
      {signed ? (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-desk p-4">
          <p className="sub text-xs font-semibold">What {first(p.name)} reads</p>
          <p className="text-[15px]">{r.patientMessage}</p>
          <p className="sub text-[13px]">✓ Signed{r.signedBy ? ` by ${r.signedBy}` : ''} at {lagosTime(r.signedAt!)} · sent to {first(p.name)}</p>
        </div>
      ) : (
        <>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">What {first(p.name)} will read <span className="sub font-normal">plain words: what it means and what happens next</span>
            <textarea rows={4} className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          {sign.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{sign.error.message} Nothing was sent; your message is kept.</p>}
          <button type="button" className={btn.primary} disabled={!message.trim() || sign.isPending}
            onClick={async () => { if (await confirm({ title: `Sign off and send to ${first(p.name)}?`, body: 'Your name goes on it, with the time. They can read it straight away.', yes: 'Sign and send' })) sign.mutate({ id: r.id, message: message.trim() }, { onSuccess: () => onSigned(r.id) }) }}>
            {sign.isPending ? 'Signing…' : message.trim() ? 'Sign off and send' : 'Write the message first'}
          </button>
        </>
      )}
    </Panel>
  )
}

// Results waiting for the doctor who ordered them. Patients see a result only once it is signed.
const ResultsLive = () => {
  const [params] = useSearchParams()
  const list = useResultsToReview()
  const [picked, setPicked] = useState<string | null>(params.get('open'))
  const open = picked ?? list.data?.[0]?.id ?? null
  const result = useResult(open)

  return (
    <>
      <PageHead kicker={`From the lab · ${list.data?.length ?? 0} waiting for you`} title="Results to review" />
      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-3">
          {list.isPending && <Loading label="Loading results" />}
          {list.isError && <ErrorCard title="We could not load your results." body={list.error.message} />}
          {list.data?.length === 0 && <p className="panel sub p-4 text-sm">Nothing to review. New results from the lab show up here.</p>}
          <ul className="flex flex-col gap-2" aria-label="Waiting results">
            {list.data?.map((x) => (
              <li key={x.id}>
                <button type="button" aria-current={x.id === open} onClick={() => setPicked(x.id)}
                  className={`panel flex w-full flex-col gap-1 p-4 text-left ${x.id === open ? 'ring-2 ring-indigo' : ''}`}>
                  <span className="sub text-xs">{x.order.testName} · {lagosDay(x.reportedAt)}</span>
                  <span className="font-semibold">{x.order.patient.name}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    <Pill tone={FLAG[x.worstFlag].tone}>{x.worstFlag === 'NORMAL' ? 'All normal' : FLAG[x.worstFlag].text}</Pill>
                    {x.criticalUnseen && <Pill tone="alarm">Not seen yet</Pill>}
                    {x.corrected && <Pill tone="kola">Corrected</Pill>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Note>Patients see a result only after you sign it off.</Note>
        </div>
        {result.isPending && open && <Loading label="Opening the result" />}
        {result.isError && <ErrorCard title="We could not open this result." body={result.error.message} />}
        {/* After signing, the result stays open so the doctor sees what was sent. */}
        {result.data && <ResultPanel key={result.data.id} r={result.data} onSigned={setPicked} />}
      </div>
    </>
  )
}

export default ResultsLive
