import { ErrorCard, Loading, Logo, naira } from '@ilera/ui'
import { useParams } from 'react-router'
import Screen from '../../../components/Screen'
import { METHOD } from '../../../lib/api/billing'
import { HOSPITAL } from '../../../lib/demo/world'
import { lagosDayTime } from '../../../lib/time'
import { useReceipt } from '../queries'

const kobo = (k: number) => naira(k / 100)

const ReceiptLive = () => {
  const { id } = useParams()
  const r = useReceipt(id)
  if (r.isPending) return <Screen title="Receipt" back="/bill"><Loading label="Loading the receipt" /></Screen>
  if (r.isError) return <Screen title="Receipt" back="/bill"><ErrorCard title="We could not load this receipt." body={r.error.message} /></Screen>
  const x = r.data

  const share = async () => {
    const text = `${HOSPITAL.name} receipt ${x.receipt}: ${kobo(x.amountKobo)} paid.`
    if (navigator.share) await navigator.share({ title: 'Receipt', text }).catch(() => {})
  }

  return (
    <Screen title="Receipt" back="/bill">
      <section className="flex flex-col gap-4 rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold">{HOSPITAL.name}</span>
            <span className="text-[13px] text-muted">{HOSPITAL.city}</span>
          </span>
          <Logo withName={false} tile="#1A2370" dots="#FFFFFF" size={34} />
        </div>
        <div className="flex flex-col items-start gap-1">
          <span className="rounded-full bg-safe px-2.5 py-1 text-xs font-semibold text-safe-ink">Paid</span>
          <span className="font-display text-[34px] leading-none font-bold">{kobo(x.amountKobo)}</span>
          <span className="text-[13px] text-muted">{lagosDayTime(x.paidAt)} · {METHOD[x.method]}{x.channel ? ` (${x.channel.replace('_', ' ')})` : ''}</span>
        </div>
        <div className="flex flex-col gap-2">
          {x.lines.map((l) => (
            <div key={l.id} className="flex justify-between gap-3">
              <span className="text-[15px]">{l.description}</span>
              <span className="font-mono text-[15px]">{kobo(l.amountKobo)}</span>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-mist pt-3 font-semibold">
            <span className="text-[15px]">You paid</span>
            <span className="font-mono text-[15px]">{kobo(x.amountKobo)}</span>
          </div>
        </div>
        <div className="flex justify-between border-t border-dashed border-line pt-3 text-[13px] text-muted">
          <span>{x.patientName}{x.hospitalNumber ? ` · ${x.hospitalNumber}` : ''}</span>
          <span className="font-mono">{x.receipt}</span>
        </div>
      </section>
      <p className="m-0 text-center text-sm text-muted">No need to show this. The lab and pharmacy already see it is paid.</p>
      {typeof navigator.share === 'function' && (
        <button type="button" onClick={() => void share()} className="mt-auto h-[52px] rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Share</button>
      )}
    </Screen>
  )
}

export default ReceiptLive
