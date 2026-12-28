import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, Title } from '@/components/ui'
import { useBill, usePayAtDesk, usePayFromDeposit } from '../hooks/use-billing'
import DepositBox from './deposit-box'
import LineDiscount from './line-discount'
import RefundBox from './refund-box'
import SchemeBox from './scheme-box'
import { kobo } from '../lib/format'
import type { PayMethod, Receipt } from '../types'
import { lagosDay } from '@/lib/format'

const METHODS: Array<[PayMethod, string]> = [['CASH', 'Cash'], ['CARD_AT_DESK', 'Card'], ['TRANSFER_AT_DESK', 'Transfer']]

// What this patient still owes, and taking it at the desk. Nothing waits for payment.
// admin: also discounts lines and records money given back from a deposit.
const DeskPayment = ({ patientId, firstName, note, admin = false }: { patientId: string; firstName: string; note?: string; admin?: boolean }) => {
  const confirm = useConfirm()
  const bill = useBill(patientId)
  const pay = usePayAtDesk()
  const fromDeposit = usePayFromDeposit()
  const [off, setOff] = useState<Record<string, boolean>>({})
  const [method, setMethod] = useState<PayMethod>('CASH')
  const [receipt, setReceipt] = useState<Receipt | null>(null)

  if (bill.isPending) return <Loading label="Loading the bill" />
  if (bill.isError) return <ErrorCard title="We could not load the bill." body={bill.error.message} />
  const picked = bill.data.due.filter((l) => !off[l.id])
  const total = picked.reduce((t, l) => t + l.amountKobo, 0)

  return (
    <section aria-label="Bill" className="flex flex-col gap-3 border-t border-rule pt-4">
      <Title right={<span className="sub text-xs">{bill.data.hospitalNumber}</span>}>Bill</Title>
      {receipt && (
        <p role="status" className="rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm font-semibold text-accent">
          ✓ {kobo(receipt.amountKobo)} paid · receipt <span className="font-mono">{receipt.receipt}</span>
        </p>
      )}
      <SchemeBox key={bill.data.scheme?.hmoId ?? 'none'} patientId={patientId} scheme={bill.data.scheme} />
      {(bill.data.covered?.length ?? 0) > 0 && (
        <p className="sub text-[13px]">{bill.data.scheme?.name ?? 'The scheme'} pays all of: {bill.data.covered!.map((l) => `${l.description} (${kobo(l.hmoKobo ?? 0)})`).join(', ')}.</p>
      )}
      {bill.data.due.length === 0 ? (
        <p className="sub text-sm">Nothing to pay.</p>
      ) : (
        <>
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="sr-only">What {firstName} is paying for</legend>
            {bill.data.due.map((l) => (
              <div key={l.id} className="flex flex-col rounded-xl px-2 py-2 hover:bg-desk">
                <label className="flex cursor-pointer items-center gap-3">
                  <input type="checkbox" className="h-4 w-4 accent-accent" checked={!off[l.id]} onChange={() => setOff({ ...off, [l.id]: !off[l.id] })} />
                  <span className="flex flex-1 flex-col text-[15px]">
                    <span>{l.description} <span className="sub text-[13px]">· {lagosDay(l.createdAt)}</span></span>
                    {l.discountKobo > 0 && <span className="sub text-xs">{kobo(l.discountKobo)} off · {l.discountReason}</span>}
                    {(l.hmoKobo ?? 0) > 0 && <span className="sub text-xs">Scheme pays {kobo(l.hmoKobo!)} of {kobo(l.unitKobo * l.quantity)}</span>}
                  </span>
                  <span className="font-mono text-[15px]">{kobo(l.amountKobo)}</span>
                </label>
                {admin && <div className="pl-7"><LineDiscount line={l} /></div>}
              </div>
            ))}
          </fieldset>
          <div role="radiogroup" aria-label="How they pay" className="flex gap-1 rounded-xl bg-desk p-1">
            {METHODS.map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                className={`h-9 flex-1 rounded-lg text-sm font-semibold ${method === m ? 'bg-white shadow-sm' : 'sub'}`}>{l}</button>
            ))}
          </div>
          {bill.data.depositLeftKobo > 0 && (
            <button type="button" className={btn.secondary} disabled={total === 0 || total > bill.data.depositLeftKobo || fromDeposit.isPending}
              onClick={async () => {
                if (await confirm({ title: `Pay ${kobo(total)} from the deposit?`, body: `${kobo(bill.data.depositLeftKobo - total)} stays on the deposit.`, yes: 'Pay from the deposit' })) {
                  fromDeposit.mutate({ patientId, chargeIds: picked.map((l) => l.id) }, { onSuccess: (r) => { setReceipt(r); setOff({}) } })
                }
              }}>
              {total > bill.data.depositLeftKobo ? `Deposit has only ${kobo(bill.data.depositLeftKobo)}` : `Pay ${kobo(total)} from the deposit`}
            </button>
          )}
          {(pay.error ?? fromDeposit.error) && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{(pay.error ?? fromDeposit.error)?.message}</p>}
          <button type="button" className={btn.primary} disabled={total === 0 || pay.isPending}
            onClick={async () => {
              if (await confirm({ title: `Take ${kobo(total)}?`, body: `${METHODS.find(([m]) => m === method)?.[1]}. Only say yes once the money is in your hand or the transfer shows.`, yes: 'Payment taken' })) {
                pay.mutate({ patientId, chargeIds: picked.map((l) => l.id), method }, { onSuccess: (r) => { setReceipt(r); setOff({}) } })
              }
            }}>
            {pay.isPending ? 'Saving…' : total ? `Take ${kobo(total)}` : 'Pick something to pay'}
          </button>
        </>
      )}
      {bill.data.depositLeftKobo > 0 && <p className="text-sm">On deposit: <span className="font-mono font-semibold">{kobo(bill.data.depositLeftKobo)}</span> left</p>}
      <DepositBox patientId={patientId} />
      {admin && bill.data.deposits.filter((d) => d.leftKobo > 0).map((d) => (
        <RefundBox key={d.reference} patientId={patientId} from={d.reference} upToKobo={d.leftKobo} label={`Give back what is left on ${d.reference}`} />
      ))}
      {bill.data.refunds.length > 0 && (
        <ul className="sub flex flex-col gap-1 text-xs">
          {bill.data.refunds.map((r) => <li key={r.reference}><span className="font-mono">{r.reference}</span> · {kobo(r.amountKobo)} given back from {r.from} · {r.reason}{r.givenBy ? ` · ${r.givenBy}` : ''}</li>)}
        </ul>
      )}
      <Note>{note ?? `${firstName} gets the medicines either way. The bill never holds a patient.`}</Note>
    </section>
  )
}

export default DeskPayment
