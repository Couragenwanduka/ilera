import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, Title } from '@/components/ui'
import { useBill, usePayAtDesk } from '../hooks/use-billing'
import { kobo } from '../lib/format'
import type { PayMethod, Receipt } from '../types'
import { lagosDay } from '@/lib/format'

const METHODS: Array<[PayMethod, string]> = [['CASH', 'Cash'], ['CARD_AT_DESK', 'Card'], ['TRANSFER_AT_DESK', 'Transfer']]

// What this patient still owes, and taking it at the desk. Nothing waits for payment.
const DeskPayment = ({ patientId, firstName, note }: { patientId: string; firstName: string; note?: string }) => {
  const confirm = useConfirm()
  const bill = useBill(patientId)
  const pay = usePayAtDesk()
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
      {bill.data.due.length === 0 ? (
        <p className="sub text-sm">Nothing to pay.</p>
      ) : (
        <>
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="sr-only">What {firstName} is paying for</legend>
            {bill.data.due.map((l) => (
              <label key={l.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-desk">
                <input type="checkbox" className="h-4 w-4 accent-accent" checked={!off[l.id]} onChange={() => setOff({ ...off, [l.id]: !off[l.id] })} />
                <span className="flex-1 text-[15px]">{l.description} <span className="sub text-[13px]">· {lagosDay(l.createdAt)}</span></span>
                <span className="font-mono text-[15px]">{kobo(l.amountKobo)}</span>
              </label>
            ))}
          </fieldset>
          <div role="radiogroup" aria-label="How they pay" className="flex gap-1 rounded-xl bg-desk p-1">
            {METHODS.map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
                className={`h-9 flex-1 rounded-lg text-sm font-semibold ${method === m ? 'bg-white shadow-sm' : 'sub'}`}>{l}</button>
            ))}
          </div>
          {pay.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{pay.error.message}</p>}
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
      <Note>{note ?? `${firstName} gets the medicines either way. The bill never holds a patient.`}</Note>
    </section>
  )
}

export default DeskPayment
