import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { useTakeDeposit } from '../hooks/use-billing'
import { kobo } from '../lib/format'
import type { PayMethod } from '../types'

const METHODS: Array<[PayMethod, string]> = [['CASH', 'Cash'], ['CARD_AT_DESK', 'Card'], ['TRANSFER_AT_DESK', 'Transfer']]

// Taking money ahead, such as on admission. It pays lines later; what is left can be given back.
const DepositBox = ({ patientId }: { patientId: string }) => {
  const confirm = useConfirm()
  const take = useTakeDeposit()
  const [open, setOpen] = useState(false)
  const [naira, setNaira] = useState('')
  const [method, setMethod] = useState<PayMethod>('CASH')
  const amount = Math.round(Number(naira) * 100)
  const ok = Number.isFinite(amount) && amount >= 100

  if (!open) return <button type="button" className={`${btn.small} self-start`} onClick={() => setOpen(true)}>Take a deposit</button>
  return (
    <form className="flex flex-col gap-2 rounded-xl bg-desk p-3" onSubmit={async (e) => {
      e.preventDefault()
      if (await confirm({ title: `Take a ${kobo(amount)} deposit?`, body: 'Only say yes once the money is in your hand or the transfer shows.', yes: 'Deposit taken' })) {
        take.mutate({ patientId, amountKobo: amount, method }, { onSuccess: () => { setNaira(''); setOpen(false) } })
      }
    }}>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Deposit, in naira
        <input inputMode="decimal" className={inputCls} value={naira} onChange={(e) => setNaira(e.target.value.replace(/[^\d.]/g, ''))} placeholder="e.g. 50000" />
      </label>
      <div role="radiogroup" aria-label="How they pay the deposit" className="flex gap-1 rounded-xl bg-white p-1">
        {METHODS.map(([m, l]) => (
          <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => setMethod(m)}
            className={`h-9 flex-1 rounded-lg text-sm font-semibold ${method === m ? 'bg-desk shadow-sm' : 'sub'}`}>{l}</button>
        ))}
      </div>
      {take.isError && <p role="alert" className="text-sm text-alarm">! {take.error.message}</p>}
      <div className="flex gap-2">
        <button className={btn.small} disabled={!ok || take.isPending}>{take.isPending ? 'Saving…' : ok ? `Take ${kobo(amount)}` : 'Type an amount'}</button>
        <button type="button" className={btn.small} onClick={() => setOpen(false)}>Not now</button>
      </div>
    </form>
  )
}

export default DepositBox
