import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { useRefund } from '../hooks/use-billing'
import { kobo } from '../lib/format'

// Records money given back by hand, from a receipt (RC-…) or a deposit (DP-…). The admin only.
const RefundBox = ({ patientId, from, upToKobo, label = 'Give money back' }: { patientId: string; from: string; upToKobo: number; label?: string }) => {
  const confirm = useConfirm()
  const refund = useRefund()
  const [open, setOpen] = useState(false)
  const [naira, setNaira] = useState(String(upToKobo / 100))
  const [method, setMethod] = useState<'CASH' | 'TRANSFER_AT_DESK'>('TRANSFER_AT_DESK')
  const [reason, setReason] = useState('')
  const amount = Math.round(Number(naira) * 100)
  const ok = amount >= 1 && amount <= upToKobo && reason.trim()

  if (!open) return <button type="button" className={`${btn.small} self-start`} onClick={() => setOpen(true)}>{label}</button>
  return (
    <form className="flex flex-col gap-2 rounded-xl bg-desk p-3" onSubmit={async (e) => {
      e.preventDefault()
      if (await confirm({ title: `Record ${kobo(amount)} given back?`, body: `From ${from}. Say yes once the money has gone back; Ìlera only records it.`, yes: 'Record it' })) {
        refund.mutate({ patientId, from, amountKobo: amount, method, reason: reason.trim() }, { onSuccess: () => setOpen(false) })
      }
    }}>
      <p className="text-sm font-semibold">Give back from <span className="font-mono">{from}</span> · up to {kobo(upToKobo)}</p>
      <div className="flex flex-wrap gap-2">
        <input aria-label="Amount given back, in naira" inputMode="decimal" className={`${inputCls} w-32`} value={naira} onChange={(e) => setNaira(e.target.value.replace(/[^\d.]/g, ''))} />
        <select aria-label="How it goes back" className={`${inputCls} w-36`} value={method} onChange={(e) => setMethod(e.target.value as 'CASH' | 'TRANSFER_AT_DESK')}>
          <option value="TRANSFER_AT_DESK">Transfer</option>
          <option value="CASH">Cash</option>
        </select>
      </div>
      <input aria-label="Why it is given back" className={inputCls} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why, e.g. test cancelled" />
      {refund.isError && <p role="alert" className="text-sm text-alarm">! {refund.error.message}</p>}
      <div className="flex gap-2">
        <button className={btn.small} disabled={!ok || refund.isPending}>{refund.isPending ? 'Saving…' : 'Record it'}</button>
        <button type="button" className={btn.small} onClick={() => setOpen(false)}>Not now</button>
      </div>
    </form>
  )
}

export default RefundBox
