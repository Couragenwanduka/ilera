import { ErrorCard, Loading, naira } from '@ilera/ui'
import { Link, Navigate, useSearchParams } from 'react-router'
import Screen from '@/components/screen'
import { usePaymentCheck } from '../../hooks/use-billing'

const kobo = (k: number) => naira(k / 100)

// Paystack sends the patient back here with ?reference=. The hospital asks Paystack itself;
// the address bar alone never marks anything paid.
const PayLive = () => {
  const [params] = useSearchParams()
  const reference = params.get('reference') ?? params.get('trxref')
  const check = usePaymentCheck(reference)
  if (!reference) return <Navigate to="/bill" replace />

  const s = check.data
  return (
    <Screen title="Payment" back={s?.status === 'SUCCESS' ? undefined : '/bill'}
      footer={s && s.status !== 'PENDING' && (
        <div className="grid gap-2">
          <Link to="/bill" className="flex h-14 items-center justify-center rounded-2xl bg-indigo text-[17px] font-semibold text-white no-underline">Back to my bill</Link>
          {s.receipt && <Link to={`/bill/receipt/${s.receipt}`} className="flex h-12 items-center justify-center rounded-2xl font-semibold text-indigo no-underline">See the receipt</Link>}
        </div>
      )}>
      {check.isPending && <Loading label="Checking your payment" />}
      {check.isError && <ErrorCard title="We could not check your payment yet." body={check.error.message} safe="If money left your account, it is not lost. Your bill updates once Paystack confirms." />}
      {s?.status === 'PENDING' && (
        <section role="status" className="flex flex-col gap-2 rounded-3xl bg-amber p-5 text-amber-ink">
          <span className="text-xs font-bold tracking-wide">WAITING</span>
          <span className="font-display text-xl font-bold">Waiting for Paystack</span>
          <span className="text-sm">Bank transfers can take a few minutes. You can close the app; your bill updates on its own.</span>
          <span className="text-sm font-semibold">✓ You will not be charged twice.</span>
          <span className="font-mono text-[13px]">Reference {s.reference}</span>
        </section>
      )}
      {s?.status === 'SUCCESS' && (
        <section role="status" className="flex flex-col items-center gap-2 rounded-3xl bg-white p-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-safe text-3xl text-safe-ink" aria-hidden="true">✓</span>
          <span className="font-display text-2xl font-bold">Paid, {kobo(s.amountKobo)}</span>
          <span className="text-sm text-muted">The lab and the pharmacy can see it now.</span>
        </section>
      )}
      {s?.status === 'FAILED' && (
        <ErrorCard title="This payment did not go through."
          body={`Reference ${s.reference}. You can try again from your bill, or pay at the hospital desk.`}
          safe="If money left your account, the hospital checks it and refunds it. Nothing is lost." />
      )}
    </Screen>
  )
}

export default PayLive
