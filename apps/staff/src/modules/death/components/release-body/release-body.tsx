import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import ReleaseLive from './release-body-live'

const WHEN: Array<[string, string, string]> = [['after', 'After the burial', 'Patient support calls in 7 days'], ['plan', 'A payment plan', 'Monthly, no interest'], ['ask', 'Ask to waive it', 'Goes to the finance lead']]

// Releasing a body to the family. Calm, in order, and never held for a bill.
const ReleaseDemo = () => {
  const confirm = useConfirm()
  const [id, setId] = useState(false)
  const [form, setForm] = useState(false)
  const [when, setWhen] = useState('after')
  const [done, setDone] = useState(false)
  const ready = id && form
  const left = 2 - [id, form].filter(Boolean).length
  const steps: Array<[string, string, boolean, [string, () => void] | null]> = [
    ['Death record signed', 'Dr Okafor, 04:52', true, null],
    ['Police or coroner', 'Not needed · natural cause, recorded by the doctor', true, null],
    ['Next of kin ID checked', id ? 'Musa Garba · NIN card · checked 10:05' : 'Musa Garba, son · at the front desk', id, ['Check ID', () => setId(true)]],
    ['Release form signed', form ? 'Signed by Musa, witnessed by Mrs Adeyemi' : 'Musa signs on the desk tablet', form, ['Sign now', () => setForm(true)]],
    ['Death certificate copy', "Ready to print · also sent to Musa's phone", true, null],
  ]

  return (
    <>
      <nav className="text-sm"><Link to="/admin/beds" className="font-semibold text-accent">← Beds</Link></nav>
      <PageHead kicker="Died 04:12 today · Ward 1 · in the mortuary since 05:00" title="Release Alhaji Bello Garba" right={<span className="chip self-center rounded-full px-3 py-1 text-sm">Burial today · release by 12:00</span>} />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel label="Steps">
          <ol className="flex flex-col gap-2.5">
            {steps.map(([l, s, ok, act]) => (
              <li key={l} className="flex items-center gap-3 rounded-2xl bg-desk p-3.5">
                <span aria-hidden="true" className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm font-bold ${ok ? 'bg-accent text-white' : 'border-2 border-line'}`}>{ok ? '✓' : ''}</span>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{l}<span className="sr-only">{ok ? ', done' : ', to do'}</span></span><span className="sub text-[13px]">{s}</span></span>
                {act && !ok && <button type="button" className={btn.small} onClick={act[1]}>{act[0]}</button>}
              </li>
            ))}
          </ol>
          <Note>Musa can collect his father's things from Ward 1: a bag, a watch and ₦4,000, counted by two staff.</Note>
          <button type="button" disabled={!ready && !done} className={`h-14 rounded-2xl text-base font-semibold ${done ? 'bg-accent-soft text-accent' : ready ? 'bg-accent text-white' : 'bg-mist text-muted'}`} onClick={async () => { if (done || await confirm({ title: 'Release to the family?', body: 'This records who took the body, and when.', yes: 'Release' })) { setDone(!done) } }}>{done ? '✓ Released to Musa Garba, 10:40' : ready ? 'Release to the family' : `${left} ${left === 1 ? 'step' : 'steps'} left`}</button>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="The bill">
            <Title>The bill</Title>
            <dl className="flex flex-col divide-y divide-rule text-sm">
              <div className="flex justify-between py-2"><dt>9 days, care and tests</dt><dd className="font-mono">{naira(386500)}</dd></div>
              <div className="flex justify-between py-2"><dt>Deposit paid</dt><dd className="font-mono">−{naira(200000)}</dd></div>
              <div className="flex justify-between py-2 font-semibold"><dt>Left</dt><dd className="font-mono">{naira(186500)}</dd></div>
            </dl>
            <Note tone="safe">The body is never held for a bill.</Note>
          </Panel>
          <Panel label="When to talk about it">
            <Title>When to talk about it</Title>
            <div role="radiogroup" aria-label="When to talk about the bill" className="flex flex-col gap-2">
              {WHEN.map(([k, l, s]) => <button key={k} type="button" role="radio" aria-checked={when === k} onClick={() => setWhen(k)} className={`flex flex-col rounded-xl px-3.5 py-2.5 text-left ${when === k ? 'bg-accent text-white' : 'border border-line bg-white'}`}><span className="font-semibold">{l}</span><span className="text-[13px] opacity-80">{s}</span></button>)}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}

const ReleasePage = () => (isLive ? <ReleaseLive /> : <ReleaseDemo />)

export default ReleasePage
