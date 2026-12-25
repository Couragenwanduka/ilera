import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Check, Choice, Note, Option, PageHead, Panel, Title } from '../../components/ui'
import { btn, inputCls } from '../../components/styles'
import { HMO } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import AdmitLive from './live/AdmitLive'

const WARDS = [
  { key: 'w2', name: 'Ward 2 · Heart', sub: '8 beds free', night: 25_000, full: false },
  { key: 'w1', name: 'Ward 1 · General', sub: '1 bed free', night: 20_000, full: false },
  { key: 'icu', name: 'Intensive care', sub: 'Full · next tonight', night: 90_000, full: true },
]
const STAYS = [{ value: '0', label: '1 to 2 days', nights: 2 }, { value: '1', label: '3 to 5 days', nights: 4 }, { value: '2', label: 'A week or more', nights: 8 }]
const PLAN = ['Heart monitor', 'Observations every 2 hours', 'Nothing to eat after midnight', 'Keep her home medicines']
const SHARE = ['Daily bill', 'Short nurse updates', 'Test results']
const HMO_NIGHTS = 3
const EXTRAS = 9_000 // tests and medicines, a day

const AdmitDemo = () => {
  const confirm = useConfirm()
  const [why, setWhy] = useState('Chest pain with ECG changes. Watch the heart, repeat blood tests in 6 hours.')
  const [ward, setWard] = useState('w2')
  const [stay, setStay] = useState('1')
  const [plan, setPlan] = useState<string[]>([PLAN[0], PLAN[1]])
  const [share, setShare] = useState<string[]>([SHARE[0], SHARE[1]])
  const [sent, setSent] = useState(false)
  const w = WARDS.find((x) => x.key === ward)!
  const s = STAYS[Number(stay)]
  const low = Math.max(0, s.nights - 1 - HMO_NIGHTS) * w.night + s.nights * EXTRAS
  const high = Math.max(0, s.nights + 1 - HMO_NIGHTS) * w.night + (s.nights + 1) * EXTRAS + 20_000
  const deposit = Math.max(20_000, Math.round(high / 2 / 10_000) * 10_000)
  const flip = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

  return (
    <>
      <PageHead kicker="From emergency, Bay 1 · Ngozi Obi, 54 · PT-00915" title="Admit to a ward" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Why">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Why <span className="sub font-normal">the ward team reads this first</span>
              <textarea rows={2} className={inputCls} value={why} onChange={(e) => { setWhy(e.target.value); setSent(false) }} />
            </label>
          </Panel>
          <Panel label="Ward">
            <Title>Ward</Title>
            <div role="radiogroup" aria-label="Ward" className="grid gap-2 md:grid-cols-3">
              {WARDS.map((x) => <Option key={x.key} on={ward === x.key} disabled={x.full} onClick={() => { setWard(x.key); setSent(false) }} title={x.name} sub={x.sub} />)}
            </div>
            <Title>How long, about</Title>
            <Choice label="How long" value={stay} onChange={(v) => { setStay(v); setSent(false) }} options={STAYS} />
          </Panel>
          <Panel label="Care plan">
            <Title>Care plan for the nurses</Title>
            <div className="grid gap-3 sm:grid-cols-2">{PLAN.map((p) => <Check key={p} on={plan.includes(p)} onChange={() => setPlan(flip(plan, p))} label={p} />)}</div>
          </Panel>
          <Panel label="Family">
            <p className="text-[15px]">Family contact · Chidinma, daughter · <span className="font-mono">0803 000 0000</span> · Ngozi agreed she can see:</p>
            <div className="flex flex-wrap gap-2">
              {SHARE.map((x) => {
                const on = share.includes(x)
                return <button key={x} type="button" aria-pressed={on} onClick={() => setShare(flip(share, x))} className={`h-10 rounded-xl px-3.5 text-sm font-semibold ${on ? 'bg-indigo text-white' : 'border border-line bg-white text-ink'}`}>{on ? '✓' : '+'} {x}</button>
              })}
            </div>
          </Panel>
        </div>

        <Panel label="Cost" className="self-start">
          <Title>The family sees this before the bed is given</Title>
          <p className="font-display text-3xl font-bold">{naira(low)} to {naira(high)}</p>
          <p className="sub text-sm">For {s.label.toLowerCase()} on {w.name}, after the HMO part. Tests and medicines are in this guess.</p>
          <dl className="flex flex-col divide-y divide-rule text-[15px]">
            <div className="flex justify-between py-2"><dt>Bed, a night</dt><dd className="font-mono">{naira(w.night)}</dd></div>
            <div className="flex justify-between py-2"><dt>{HMO} pays</dt><dd>first {HMO_NIGHTS} nights</dd></div>
            <div className="flex justify-between py-2 font-semibold"><dt>Deposit to pay</dt><dd className="font-mono">{naira(deposit)}</dd></div>
          </dl>
          <Note tone="safe">From emergency, care starts now. The deposit is asked for once the family is with her.</Note>
          <button type="button" className={sent ? btn.done : btn.primary} onClick={async () => { if (sent || await confirm({ title: 'Admit Ngozi?', body: 'The bed manager is asked for a bed on this ward.', yes: 'Admit' })) { setSent(!sent) } }}>{sent ? '✓ Bed asked for' : 'Admit Ngozi'}</button>
          {sent && <p className="sub text-[13px]" role="status">Sent to the bed manager. Nurse Funke gets your care plan when the bed is given.</p>}
        </Panel>
      </div>
    </>
  )
}

const AdmitPage = () => (isLive ? <AdmitLive /> : <AdmitDemo />)

export default AdmitPage
