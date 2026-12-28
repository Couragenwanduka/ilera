import { ErrorCard, Loading } from '@ilera/ui'
import { btn } from '@/components/styles'
import { Panel, Title } from '@/components/ui'
import { lagosDay } from '@/lib/format'
import { useReview, useReviewed } from '../../hooks/use-billing'
import { kobo } from '../../lib/format'
import RefundBox from '../refund-box'

// Payments that need a person: something paid for was cancelled, or a line was paid twice.
const ReviewPanel = () => {
  const review = useReview()
  const done = useReviewed()
  return (
    <Panel label="Needs a person">
      <Title>Needs a person</Title>
      {review.isPending && <Loading label="Loading payments to check" />}
      {review.isError && <ErrorCard title="We could not load payments to check." body={review.error.message} />}
      {review.data?.length === 0 && <p className="sub text-sm">Nothing to check.</p>}
      <ul className="flex flex-col divide-y divide-rule">
        {review.data?.map((r) => (
          <li key={r.reference} className="flex flex-col gap-2 py-3">
            <span className="text-sm font-semibold">{r.patientName} · <span className="font-mono">{r.receipt}</span> · {kobo(r.amountKobo)} on {lagosDay(r.paidAt)}</span>
            <span className="sub text-xs">For: {r.items.join(', ')}{r.refundedKobo > 0 ? ` · ${kobo(r.refundedKobo)} given back already` : ''}</span>
            <div className="flex flex-wrap gap-2">
              <RefundBox patientId={r.patientId} from={r.receipt} upToKobo={r.amountKobo - r.refundedKobo} />
              <button type="button" className={btn.small} disabled={done.isPending} onClick={() => done.mutate(r.reference)}>Nothing to give back</button>
            </div>
          </li>
        ))}
      </ul>
      {done.isError && <p role="alert" className="text-sm text-alarm">! {done.error.message}</p>}
      <p className="sub text-[13px]">Ìlera records refunds; the money goes back by hand, in cash or by transfer.</p>
    </Panel>
  )
}

export default ReviewPanel
