import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Note, PageHead, Panel, Pill, Title } from '../../components/ui'
import { btn } from '../../components/styles'
import { patient, RESULTS, type Result } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import ResultsLive from './live/ResultsLive'

const Trend = ({ t }: { t: NonNullable<Result['trend']> }) => {
  const max = Math.max(...t.values, t.limit) * 1.15
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sub text-xs font-semibold">{t.label}</figcaption>
      <div className="relative flex h-28 items-end gap-4 border-b border-rule px-2">
        <span aria-hidden="true" className="absolute inset-x-0 z-10 border-t-2 border-dashed border-ink/50" style={{ bottom: `${(t.limit / max) * 100}%` }} />
        {t.values.map((v, i) => (
          <span key={i} className="flex flex-1 flex-col items-center justify-end gap-1" style={{ height: '100%' }}>
            <span className="font-mono text-xs">{v}</span>
            <span className={`w-full max-w-12 rounded-t-md ${v > t.limit ? 'bg-kola' : 'bg-indigo'}`} style={{ height: `${(v / max) * 80}%` }} />
          </span>
        ))}
      </div>
      <p className="sub text-xs">Dashed line: healthy limit, {t.limit}. Oldest on the left.</p>
    </figure>
  )
}

const ResultsDemo = () => {
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const [open, setOpen] = useState(params.get('open') ?? RESULTS[0].id)
  const [signed, setSigned] = useState<Record<string, boolean>>({})
  const [follow, setFollow] = useState<Record<string, boolean>>({})
  const r = RESULTS.find((x) => x.id === open) ?? RESULTS[0]
  const p = patient(r.patientId)!
  const waiting = RESULTS.filter((x) => !signed[x.id]).length

  return (
    <>
      <PageHead kicker={`From the lab · ${waiting} waiting for you`} title="Results to review" />
      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-2" aria-label="Waiting results">
            {RESULTS.map((x) => {
              const q = patient(x.patientId)!
              return (
                <li key={x.id}>
                  <button type="button" aria-current={x.id === r.id} onClick={() => setOpen(x.id)}
                    className={`panel flex w-full flex-col gap-1 p-4 text-left ${x.id === r.id ? 'ring-2 ring-indigo' : ''}`}>
                    <span className="sub text-xs">{x.kind} · {x.date}</span>
                    <span className="font-semibold">{q.name} · {x.title}</span>
                    <span className="flex items-center gap-2">{signed[x.id] ? <Pill tone="safe">✓ Signed</Pill> : <Pill tone={x.tone}>{x.verdict}</Pill>}</span>
                  </button>
                </li>
              )
            })}
          </ul>
          <Note>Patients see a result only after you sign it off.</Note>
        </div>

        <Panel label={r.title}>
          <Title right={<Link to={`/patients/${p.id}`} className="text-sm font-semibold text-indigo">Open record</Link>}>{r.title}</Title>
          <p className="sub text-sm">{p.name} · <span className="font-mono">{r.ref}</span></p>
          <dl className="grid gap-2.5 sm:grid-cols-3">
            {r.values.map((v) => (
              <div key={v.label} className={`rounded-2xl p-3.5 ${v.high ? 'bg-[#FCE9DC]' : 'bg-desk'}`}>
                <dt className="sub text-xs font-semibold">{v.label}</dt>
                <dd className="font-mono text-2xl">{v.value}</dd>
                {v.range && <dd className={`text-xs ${v.high ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{v.range}</dd>}
              </div>
            ))}
          </dl>
          {r.trend && <Trend t={r.trend} />}
          <div className="flex flex-col gap-1.5 rounded-2xl bg-desk p-4">
            <p className="sub text-xs font-semibold">What {p.first} will read</p>
            <p className="text-[15px]">{r.message}</p>
            {p.reads !== 'English' && <p className="sub text-[13px]">Also sent in {p.reads}, as {p.sex === 'F' ? 'she' : 'he'} chose. Checked by a person before sending.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${signed[r.id] ? btn.done : btn.primary} flex-[1.5]`} onClick={async () => { if (signed[r.id] || await confirm({ title: `Sign off and send to ${p.first}?`, body: 'Your name goes on it, with the time.', yes: 'Sign and send' })) { setSigned({ ...signed, [r.id]: !signed[r.id] }) } }}>
              {signed[r.id] ? `✓ Signed · sent to ${p.first}` : 'Sign off and send'}
            </button>
            <button type="button" className={`${follow[r.id] ? btn.done : btn.secondary} flex-1`} onClick={async () => { if (follow[r.id] || await confirm({ title: 'Offer a follow-up?', body: `${p.first} gets a text to book a visit.`, yes: 'Offer it' })) { setFollow({ ...follow, [r.id]: !follow[r.id] }) } }}>
              {follow[r.id] ? '✓ Follow-up offered' : 'Book a follow-up'}
            </button>
          </div>
        </Panel>
      </div>
    </>
  )
}

const ResultsPage = () => (isLive ? <ResultsLive /> : <ResultsDemo />)

export default ResultsPage
