import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { AiTag, Check, Note, Option, PageHead, Panel, Title } from '../../components/ui'
import { btn } from '../../components/styles'
import { HMO } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import DischargeLive from './live/DischargeLive'

const CHECKS = [
  { key: 'meds', label: 'Take-home medicines', sub: 'RX-3395 ready at the pharmacy · bisoprolol, 30 days' },
  { key: 'follow', label: 'Follow-up visit', sub: 'In 2 weeks, 10:00 with Dr Okafor · booked when ticked' },
  { key: 'pickup', label: 'Family picking her up', sub: 'Her son, 17:00 · told by Nurse Funke' },
]
const LEFT = 22_400
const PLANS = [
  { key: 'now', label: 'Family pays now', sub: 'Card or transfer, on the phone' },
  { key: 'plan', label: 'Payment plan', sub: `3 payments of ${naira(LEFT / 3)}, one a month` },
  { key: 'hmo', label: 'Ask the HMO again', sub: 'Admin sends the extra nights for approval' },
]

const DischargeDemo = () => {
  const confirm = useConfirm()
  const [signed, setSigned] = useState(false)
  const [c, setC] = useState<Record<string, boolean>>({ meds: true })
  const [plan, setPlan] = useState('plan')
  const [gone, setGone] = useState(false)
  const n = (signed ? 1 : 0) + CHECKS.filter((x) => c[x.key]).length
  const ready = n === 4

  return (
    <>
      <PageHead kicker="Ward 2, bed 3 · day 4 · reads Yoruba" title="Rukayat Sule goes home" right={<span className="chip self-center rounded-full px-3 py-1 text-sm font-semibold" role="status">{n} of 4 ready</span>} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Going-home summary">
            <Title right={<AiTag>AI DRAFT</AiTag>}>Going-home summary</Title>
            <p className="sub text-[13px]">Sent in English and Yoruba</p>
            <p className="rounded-2xl bg-desk p-4 text-[15px]">Came in with a fast, uneven heartbeat. Treated with medicine through a drip, now steady. Home on bisoprolol every morning. Rest for a week, no heavy lifting. Come back at once if the heartbeat races again or you feel faint.</p>
            <button type="button" className={`${signed ? btn.done : btn.primary} self-start`} onClick={async () => { if (signed || await confirm({ title: 'Sign the discharge summary?', body: 'Your name goes on it, with the time.', yes: 'Sign' })) { setSigned(!signed) } }}>{signed ? '✓ Signed by Dr Okafor' : 'Read and sign'}</button>
          </Panel>
          <Panel label="Before she goes">
            <div className="flex flex-col gap-3">{CHECKS.map((x) => <Check key={x.key} on={!!c[x.key]} onChange={(v) => setC({ ...c, [x.key]: v })} label={x.label} sub={x.sub} />)}</div>
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Final bill">
            <Title>Final bill</Title>
            <dl className="flex flex-col divide-y divide-rule text-[15px]">
              <div className="flex justify-between py-2"><dt>4 nights, tests, medicines</dt><dd className="font-mono">{naira(212_400)}</dd></div>
              <div className="flex justify-between py-2"><dt>{HMO}</dt><dd className="font-mono">−{naira(40_000)}</dd></div>
              <div className="flex justify-between py-2"><dt>Deposit and top-ups</dt><dd className="font-mono">−{naira(150_000)}</dd></div>
              <div className="flex justify-between py-2 font-semibold"><dt>Left to pay</dt><dd className="font-mono">{naira(LEFT)}</dd></div>
            </dl>
            <div role="radiogroup" aria-label="How the rest is paid" className="flex flex-col gap-2">
              {PLANS.map((p) => <Option key={p.key} on={plan === p.key} onClick={() => setPlan(p.key)} title={p.label} sub={p.sub} />)}
            </div>
            <Note tone="safe">She goes home either way. The bill never holds a patient.</Note>
          </Panel>
          <button type="button" disabled={!ready && !gone} className={gone ? btn.done : btn.primary} onClick={async () => { if (gone || await confirm({ title: 'Discharge Rukayat?', body: 'Her bed goes to cleaning and her family gets the summary.', yes: 'Discharge' })) { setGone(!gone) } }}>
            {gone ? '✓ Discharged at 16:40' : ready ? 'Discharge Rukayat' : `${4 - n} left before she can go`}
          </button>
          {gone && <p className="sub text-[13px]" role="status">Bed 3 goes to cleaning, then back to the bed manager. Her family gets the summary and the follow-up time.</p>}
        </div>
      </div>
    </>
  )
}

const DischargePage = () => (isLive ? <DischargeLive /> : <DischargeDemo />)

export default DischargePage
