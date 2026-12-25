import { useState } from 'react'
import { API_MODE } from '../../lib/config'
import BillLive from './live/BillLive'
import { Link, useNavigate } from 'react-router'
import Screen from '../../components/Screen'
import { Label } from '../../components/Section'
import { useDemo } from '../../lib/demo/store'
import { BILL_DUE, BILL_PAID, HMO } from '../../lib/demo/world'
import { naira } from '@ilera/ui'

const BillDemo = () => {
  const navigate = useNavigate()
  const { paid } = useDemo()
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(BILL_DUE.map((i) => [i.id, true])))
  const picked = BILL_DUE.filter((i) => on[i.id])
  const total = picked.reduce((t, i) => t + i.full - i.hmo, 0)
  const hmo = picked.reduce((t, i) => t + i.hmo, 0)
  const paidRows = paid
    ? [{ id: 'now', name: 'ECG test and medicines', sub: 'Paid today', amount: 14000, receipt: 'RC-20914' }, ...BILL_PAID]
    : BILL_PAID

  return (
    <Screen title="Bill" back="/"
      footer={!paid && (
        <button type="button" disabled={total === 0} onClick={() => navigate('/bill/pay', { state: { amount: total, ids: picked.map((i) => i.id) } })}
          className="h-14 w-full rounded-2xl bg-indigo text-[17px] font-semibold text-white disabled:bg-mist disabled:text-muted">
          {total ? `Pay ${naira(total)}` : 'Pick something to pay'}
        </button>
      )}>
      {!paid ? (
        <>
          <section className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
            <span className="text-[13px] text-soft">To pay now</span>
            <span className="font-display text-[34px] leading-none font-bold">{naira(total)}</span>
            {hmo > 0 && <span className="text-[13px] text-soft">{HMO} already took off {naira(hmo)}</span>}
          </section>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="sr-only">What to pay for</legend>
            {BILL_DUE.map((i) => {
              const c = !!on[i.id]
              return (
                <label key={i.id} className={`flex cursor-pointer items-start gap-3 rounded-3xl border-2 bg-white p-4 ${c ? 'border-indigo' : 'border-transparent'}`}>
                  <input type="checkbox" checked={c} onChange={() => setOn({ ...on, [i.id]: !c })} className="mt-1 h-5 w-5 accent-indigo" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">{i.name}</span>
                    <span className="text-[13px] text-muted">{i.sub}</span>
                    <span className="text-[13px] text-indigo">{i.hmoText}</span>
                  </span>
                  <span className="font-mono text-[15px]">{naira(i.full - i.hmo)}</span>
                </label>
              )
            })}
          </fieldset>
          <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">
            Every price is shown before the test or medicine. Nothing is added later without telling you.
          </p>
        </>
      ) : (
        <section className="flex flex-col items-start gap-1 rounded-3xl bg-safe p-5 text-safe-ink">
          <span className="text-2xl font-bold" aria-hidden="true">✓</span>
          <span className="font-display text-2xl font-bold">Nothing to pay</span>
          <span className="text-sm">The lab and the pharmacy can see your payment.</span>
        </section>
      )}

      <Label>Paid</Label>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {paidRows.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-3xl bg-white p-4">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[15px] font-semibold">{p.name}</span>
              <span className="text-[13px] text-muted">{p.sub}</span>
            </span>
            <span className="flex flex-col items-end">
              <span className="font-mono text-[15px]">{naira(p.amount)}</span>
              <Link to={`/bill/receipt/${p.receipt}`} className="text-[13px] font-semibold text-indigo">Receipt</Link>
            </span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

const BillPage = () => (API_MODE === 'live' ? <BillLive /> : <BillDemo />)

export default BillPage
