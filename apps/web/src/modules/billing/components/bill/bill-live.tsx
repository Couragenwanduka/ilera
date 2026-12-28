import { ErrorCard, Loading, naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import Screen from '@/components/screen'
import { Label } from '@/components/section'
import { METHOD } from '../../lib/format'
import { lagosDayTime } from '@/lib/time'
import { useSession } from '@/modules/auth'
import { useBill, usePayOnline } from '../../hooks/use-billing'

const kobo = (k: number) => naira(k / 100)

// The patient's own bill, or family's they act for, from the hospital system. Paying online
// finishes on Paystack's page.
const BillLive = ({ patientId, name, back = '/' }: { patientId?: string; name?: string; back?: string }) => {
  const confirm = useConfirm()
  const me = useSession()!.me
  const who = patientId ?? me.id
  const title = name ? `${name}'s bill` : 'Bill'
  const bill = useBill(who)
  const pay = usePayOnline()
  const [off, setOff] = useState<Record<string, boolean>>({})

  if (bill.isPending) return <Screen title={title} back={back}><Loading label="Loading your bill" /></Screen>
  if (bill.isError) return <Screen title={title} back={back}><ErrorCard title="We could not load your bill." body={bill.error.message} /></Screen>
  const b = bill.data
  const picked = b.due.filter((l) => !off[l.id])
  const total = picked.reduce((t, l) => t + l.amountKobo, 0)

  const start = async () => {
    if (!(await confirm({ title: `Pay ${kobo(total)} on Paystack?`, body: 'You finish on Paystack\'s secure page, by card or bank transfer. Ìlera never sees your card number.', yes: 'Go to Paystack' }))) return
    pay.mutate({ patientId: who, chargeIds: picked.map((l) => l.id) }, { onSuccess: (s) => window.location.assign(s.payUrl) })
  }

  return (
    <Screen title={title} back={back}
      footer={b.due.length > 0 && b.onlinePayment && (
        <>
        {!b.onlineLive && <p className="mb-2 text-center text-[13px] text-muted">Test mode: Paystack takes no real money. Use Paystack's test card.</p>}
        <button type="button" disabled={total === 0 || pay.isPending} onClick={() => void start()}
          className="h-14 w-full rounded-2xl bg-indigo text-[17px] font-semibold text-white disabled:bg-mist disabled:text-muted">
          {pay.isPending ? 'Opening Paystack…' : total ? `Pay ${kobo(total)}` : 'Pick something to pay'}
        </button>
        </>
      )}>
      {b.due.length > 0 ? (
        <>
          <section className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
            <span className="text-[13px] text-soft">To pay now</span>
            <span className="font-display text-[34px] leading-none font-bold">{kobo(total)}</span>
          </section>
          <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
            <legend className="sr-only">What to pay for</legend>
            {b.due.map((l) => {
              const c = !off[l.id]
              return (
                <label key={l.id} className={`flex cursor-pointer items-start gap-3 rounded-3xl border-2 bg-white p-4 ${c ? 'border-indigo' : 'border-transparent'}`}>
                  <input type="checkbox" checked={c} onChange={() => setOff({ ...off, [l.id]: c })} className="mt-1 h-5 w-5 accent-indigo" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">{l.description}</span>
                    <span className="text-[13px] text-muted">Added {lagosDayTime(l.createdAt)}</span>
                    {(l.hmoKobo ?? 0) > 0 && <span className="text-[13px] text-muted">{b.scheme?.name ?? 'Your scheme'} pays {kobo(l.hmoKobo!)} of {kobo(l.unitKobo * l.quantity)}</span>}
                  </span>
                  <span className="font-mono text-[15px]">{kobo(l.amountKobo)}</span>
                </label>
              )
            })}
          </fieldset>
          {pay.isError && (
            <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm text-ink"><span className="font-bold text-alarm">! </span>{pay.error.message}</p>
          )}
          {!b.onlinePayment && (
            <p className="m-0 rounded-2xl bg-white px-4 py-3 text-sm">
              Online payment is not set up yet. Pay at the hospital desk or the pharmacy window{b.hospitalNumber ? <>; give your hospital number, <span className="font-mono">{b.hospitalNumber}</span></> : ''}.
            </p>
          )}
          <p className="m-0 rounded-2xl bg-safe px-4 py-3 text-sm font-semibold text-safe-ink">
            Every line is added when the test, medicine or bed is ordered. Your care never waits for the bill.
          </p>
        </>
      ) : (
        <section className="flex flex-col items-start gap-1 rounded-3xl bg-safe p-5 text-safe-ink">
          <span className="text-2xl font-bold" aria-hidden="true">✓</span>
          <span className="font-display text-2xl font-bold">Nothing to pay</span>
          <span className="text-sm">The lab and the pharmacy can see your payments.</span>
        </section>
      )}

      {b.scheme && (
        <p className="m-0 rounded-2xl bg-white px-4 py-3 text-sm">
          {b.scheme.name} · enrolee number <span className="font-mono">{b.scheme.enroleeNumber}</span>. The hospital claims the scheme's part from them.
          {(b.covered?.length ?? 0) > 0 && <> Paid in full by the scheme: {b.covered!.map((l) => l.description).join(', ')}.</>}
        </p>
      )}

      <Label>Paid</Label>
      {b.paid.length === 0 ? <p className="m-0 text-sm text-muted">No payments yet.</p> : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {b.paid.map((p) => (
            <li key={p.receipt} className="flex items-center gap-3 rounded-3xl bg-white p-4">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[15px] font-semibold">{p.items.join(', ')}</span>
                <span className="text-[13px] text-muted">{METHOD[p.method]} · {lagosDayTime(p.paidAt)}</span>
              </span>
              <span className="flex flex-col items-end">
                <span className="font-mono text-[15px]">{kobo(p.amountKobo)}</span>
                <Link to={`/bill/receipt/${p.receipt}`} className="text-[13px] font-semibold text-indigo">Receipt</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  )
}

export default BillLive
