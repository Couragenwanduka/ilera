import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { useDiscount } from '../hooks/use-billing'
import { kobo } from '../lib/format'
import type { BillLine } from '../types'

// The admin takes an amount off one unpaid line, with a reason. Taking it all off removes the line.
const LineDiscount = ({ line }: { line: BillLine }) => {
  const discount = useDiscount()
  const [open, setOpen] = useState(false)
  const [naira, setNaira] = useState('')
  const [reason, setReason] = useState('')
  const full = line.unitKobo * line.quantity
  const amount = Math.round(Number(naira) * 100)
  const ok = amount >= 1 && amount <= full && reason.trim()

  if (!open) return <button type="button" className="sub text-xs underline" onClick={() => setOpen(true)}>Discount</button>
  return (
    <form className="mt-1 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); discount.mutate({ chargeId: line.id, amountKobo: amount, reason: reason.trim() }, { onSuccess: () => setOpen(false) }) }}>
      <input aria-label={`Discount on ${line.description}, in naira`} inputMode="decimal" className={`${inputCls} w-32`} value={naira}
        onChange={(e) => setNaira(e.target.value.replace(/[^\d.]/g, ''))} placeholder={`Up to ${kobo(full)}`} />
      <input aria-label={`Why ${line.description} is discounted`} className={`${inputCls} min-w-40 flex-1`} maxLength={160} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why, e.g. hardship, approved by finance" />
      <button className={btn.small} disabled={!ok || discount.isPending}>Save</button>
      <button type="button" className={btn.small} onClick={() => setOpen(false)}>Not now</button>
      {discount.isError && <p role="alert" className="w-full text-sm text-alarm">! {discount.error.message}</p>}
    </form>
  )
}

export default LineDiscount
