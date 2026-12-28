import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Choice, Note, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { useAdmission, useDischarge, useMyAdmissions } from '../../hooks/use-ward'
import { lagosDay } from '@/lib/format'
import type { Checklist } from '../../types'
import ExpectedHome from './expected-home'

type Answers = { [K in keyof Checklist]: Checklist[K] | '' }

// Saved with the stay. "At the pharmacy" and "Booked" are checked against real prescriptions and bookings.
const BEFORE = [
  { key: 'meds', label: 'Take-home medicines', options: [{ value: 'AT_PHARMACY', label: 'Prescribed, at the pharmacy' }, { value: 'NONE', label: 'None' }] },
  { key: 'followUp', label: 'Follow-up', options: [{ value: 'BOOKED', label: 'Booked' }, { value: 'NOT_NEEDED', label: 'Not needed' }] },
  { key: 'home', label: 'Getting home', options: [{ value: 'FAMILY', label: 'Family' }, { value: 'TRANSPORT', label: 'Transport arranged' }, { value: 'OWN_WAY', label: 'On their own' }] },
] as const

const ANSWER: Record<string, string> = Object.fromEntries(BEFORE.flatMap((b) => b.options.map((o) => [`${b.key}.${o.value}`, o.label])))

// Send a patient home with a summary in plain words. The bed goes to cleaning. Real data.
const DischargeLive = () => {
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const id = params.get('admission')
  const mine = useMyAdmissions()
  const admission = useAdmission(id)
  const discharge = useDischarge()
  const [summary, setSummary] = useState('')
  const [answers, setAnswers] = useState<Answers>({ meds: '', followUp: '', home: '' })

  if (!id) {
    const onWard = mine.data?.filter((a) => a.status === 'ADMITTED') ?? []
    return (
      <>
        <PageHead kicker="Your patients on the wards" title="Send someone home" />
        {mine.isPending && <Loading label="Loading your patients" />}
        {mine.isError && <ErrorCard title="We could not load your patients." body={mine.error.message} />}
        {mine.data && onWard.length === 0 && <p className="panel sub p-4 text-sm">None of your patients are on a ward.</p>}
        <ul className="flex flex-col gap-2">
          {onWard.map((a) => (
            <li key={a.id}><button type="button" onClick={() => setParams({ admission: a.id })} className="panel flex w-full items-center gap-3 p-4 text-left">
              <span className="flex flex-1 flex-col"><span className="font-semibold">{a.patient.name}</span><span className="sub text-[13px]">{a.ward}, {a.bed} · day {a.day}{a.expectedDischarge ? ` · expected home ${lagosDay(`${a.expectedDischarge}T12:00:00+01:00`)}` : ''}</span></span>
              <span aria-hidden="true">›</span>
            </button></li>
          ))}
        </ul>
      </>
    )
  }

  if (admission.isPending) return <Loading label="Opening the stay" />
  if (admission.isError) return <ErrorCard title="We could not open this stay." body={admission.error.message} />
  const a = admission.data
  const first = a.patient.name.split(' ')[0]
  const done = discharge.data?.id === a.id ? discharge.data : a.status === 'DISCHARGED' ? a : null
  const ready = summary.trim() && BEFORE.every((b) => answers[b.key])

  if (done) {
    return (
      <Panel label="Discharged" className="max-w-xl">
        <p aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-safe text-2xl text-[#1E6B43]">✓</p>
        <h1 className="font-display text-2xl font-bold">{first} is going home</h1>
        <p className="text-[15px]">{a.bed} on {a.ward} goes to cleaning, then back to the bed manager.</p>
        <p className="rounded-2xl bg-desk p-4 text-[15px]">{done.dischargeSummary}</p>
        {done.checklist && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {BEFORE.map((b) => <div key={b.key} className="contents"><dt className="sub">{b.label}</dt><dd className="font-semibold">{ANSWER[`${b.key}.${done.checklist?.[b.key]}`]}</dd></div>)}
          </dl>
        )}
        <Link to="/" className={btn.primary}>Back to Today</Link>
      </Panel>
    )
  }

  return (
    <>
      <PageHead kicker={`${a.ward}, ${a.bed ?? '–'} · day ${a.day}${a.admittedAt ? ` · in since ${lagosDay(a.admittedAt)}` : ''}`} title={`${a.patient.name} goes home`} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Why they came in">
            <Title>Why they came in</Title>
            <p className="text-[15px]">{a.reason}</p>
          </Panel>
          {a.status === 'ADMITTED' && <ExpectedHome key={a.expectedDischarge ?? 'none'} a={a} />}
          <Panel label="Going-home summary">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Going-home summary <span className="sub font-normal">what {first} and the family read: what happened, medicines, when to come back</span>
              <textarea rows={6} className={inputCls} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Short sentences. No abbreviations." />
            </label>
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Before they go">
            <Title>Before {first} goes</Title>
            <div className="flex flex-col gap-4">
              {BEFORE.map((b) => (
                <div key={b.key} className="flex flex-col gap-1.5">
                  <p className="text-sm font-semibold">{b.label}</p>
                  <Choice<string> label={b.label} value={answers[b.key]} options={[...b.options]} onChange={(v) => setAnswers((x) => ({ ...x, [b.key]: v }))} />
                </div>
              ))}
            </div>
            <p className="sub text-[13px]">Saved with the stay. Ìlera checks there is a booking or prescription when you say there is.</p>
            <Note tone="safe">{first} goes home either way. The bill never holds a patient.</Note>
          </Panel>
          {discharge.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{discharge.error.message} Your summary is kept.</p>}
          <button type="button" className={btn.primary} disabled={!ready || discharge.isPending}
            onClick={async () => { if (await confirm({ title: `Discharge ${first}?`, body: 'Your name goes on the summary, with the time. The bed goes to cleaning.', yes: 'Discharge' })) discharge.mutate({ id: a.id, summary: summary.trim(), checklist: answers as Checklist }) }}>
            {discharge.isPending ? 'Saving…' : ready ? `Discharge ${first}` : 'Write the summary and answer each item'}
          </button>
        </div>
      </div>
    </>
  )
}

export default DischargeLive
