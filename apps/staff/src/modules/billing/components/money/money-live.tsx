import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { useMoney, usePrices } from '../../hooks/use-billing'
import { CHARGE_KIND, PAY_METHOD, kobo } from '../../lib/format'
import type { ChargeKind, PayMethod } from '../../types'
import FindBill from './find-bill'
import ReviewPanel from './review-panel'
import HmoPanel from './hmo-panel'
import ClaimsPanel from './claims-panel'

const KINDS = Object.keys(CHARGE_KIND) as ChargeKind[]
const METHODS = (Object.keys(PAY_METHOD) as PayMethod[]).filter((k) => k !== 'DEPOSIT')

// Money taken and still owed, from the bills. Real data.
const MoneyLive = () => {
  const [period, setPeriod] = useState<'today' | 'month'>('month')
  const money = useMoney(period)
  const prices = usePrices()

  const tabs = (
    <div role="tablist" aria-label="Period" className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">
      {([['today', 'Today'], ['month', 'This month']] as const).map(([k, l]) => (
        <button key={k} role="tab" type="button" aria-selected={period === k} onClick={() => setPeriod(k)}
          className={`h-9 rounded-lg px-3.5 text-sm ${period === k ? 'bg-accent font-semibold text-white' : ''}`}>{l}</button>
      ))}
    </div>
  )
  if (money.isPending) return <><PageHead kicker="Money taken, and what is still owed" title="Money" right={tabs} /><Loading label="Loading money" /></>
  if (money.isError) return <ErrorCard title="We could not load the money page." body={money.error.message} />
  const m = money.data
  const max = Math.max(1, ...KINDS.map((k) => m.takenByKind[k] ?? 0))
  const methodTotal = METHODS.reduce((t, k) => t + (m.takenByMethod[k] ?? 0), 0)
  const stats: Array<[string, string]> = [
    [kobo(m.takenKobo), 'taken in, deposits included'], [kobo(m.owedKobo), 'still owed, all time'], [String(m.payments), m.payments === 1 ? 'payment' : 'payments'], [String(m.needsReview), 'to check or refund'],
    [kobo(m.depositsHeldKobo), 'held on deposits now'], [kobo(m.refundedKobo), 'given back'], [kobo(m.discountedKobo), 'taken off in discounts'], [kobo(m.depositsTakenKobo), 'deposits taken'],
  ]

  return (
    <>
      <PageHead kicker="Money taken, and what is still owed" title="Money" right={tabs} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([n, l]) => <div key={l} className="panel p-4"><dd className="font-display text-[28px] font-bold">{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      {m.needsReview > 0 && <Note tone="kola">{m.needsReview} {m.needsReview === 1 ? 'payment needs' : 'payments need'} a person: paid for something later cancelled, paid twice, or the wrong amount came in. Refund or move it.</Note>}
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Where it comes from">
            <Title>Where it comes from</Title>
            <ul className="flex flex-col gap-3">
              {KINDS.map((k) => {
                const v = m.takenByKind[k] ?? 0
                return (
                  <li key={k} className="grid grid-cols-[130px_1fr_100px] items-center gap-3">
                    <span className="font-semibold">{CHARGE_KIND[k]}</span>
                    <span className="h-3 rounded-full bg-mist"><span className="block h-full rounded-full bg-accent" style={{ width: `${(v / max) * 100}%` }} /></span>
                    <span className="text-right font-mono">{kobo(v)}</span>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <FindBill />
          <Panel label="How people pay">
            <Title>How people pay</Title>
            {methodTotal === 0 ? <p className="sub text-sm">No payments yet.</p> : (
              <ul className="flex flex-col divide-y divide-rule text-sm">
                {METHODS.filter((k) => m.takenByMethod[k]).map((k) => (
                  <li key={k} className="flex justify-between py-2"><span>{PAY_METHOD[k]}</span><span className="font-mono">{kobo(m.takenByMethod[k]!)} · {Math.round((m.takenByMethod[k]! / methodTotal) * 100)}%</span></li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <ReviewPanel />
          <HmoPanel />
          <ClaimsPanel />
          <Panel label="Still owed">
            <Title>Still owed</Title>
            <ul className="flex flex-col divide-y divide-rule text-sm">
              {KINDS.map((k) => <li key={k} className="flex justify-between py-2"><span>{CHARGE_KIND[k]}</span><span className="font-mono">{kobo(m.owedByKind[k] ?? 0)}</span></li>)}
            </ul>
            <p className="sub text-[13px]">Lines on patients' bills not yet paid. Ward nights are added each night, just after midnight.</p>
          </Panel>
          {prices.data && (
            <Panel label="Prices">
              <Title right={<span className="sub text-xs">Set by finance</span>}>Prices</Title>
              <dl className="flex flex-col divide-y divide-rule text-sm">
                <div className="flex justify-between py-2"><dt>Clinic visit</dt><dd className="font-mono">{kobo(prices.data.clinicVisit)}</dd></div>
                <div className="flex justify-between py-2"><dt>Theatre, per hour</dt><dd className="font-mono">{kobo(prices.data.theatreHour)}</dd></div>
                {Object.entries(prices.data.bedNight).map(([code, k]) => <div key={code} className="flex justify-between py-2"><dt>Bed night, {code}</dt><dd className="font-mono">{kobo(k)}</dd></div>)}
              </dl>
              <p className="sub text-[13px]">Development prices. Finance sets the real ones before use.</p>
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}

export default MoneyLive
