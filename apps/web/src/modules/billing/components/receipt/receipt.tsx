import { useState } from 'react'
import { API_MODE } from '../../lib/config'
import ReceiptLive from './live/ReceiptLive'
import { useParams } from 'react-router'
import { Logo, naira } from '@ilera/ui'
import Screen from '../../components/Screen'
import { useSession } from '../auth/session'
import { BILL_DUE, BILL_PAID, HMO, HOSPITAL, PATIENT_NO } from '../../lib/demo/world'

const Line = ({ name, amount, strong = false }: { name: string; amount: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-3 ${strong ? 'border-t border-mist pt-3 font-semibold' : ''}`}>
    <span className="text-[15px]">{name}</span>
    <span className="font-mono text-[15px]">{amount}</span>
  </div>
)

const ReceiptDemo = () => {
  const { id } = useParams()
  const me = useSession()!.me
  const [saved, setSaved] = useState(false)
  const old = BILL_PAID.find((p) => p.receipt === id)
  const hmo = BILL_DUE.reduce((t, i) => t + i.hmo, 0)
  const total = old ? old.amount : BILL_DUE.reduce((t, i) => t + i.full - i.hmo, 0)

  const share = async () => {
    const text = `${HOSPITAL.name} receipt ${id}: ${naira(total)} paid.`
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
          <span className="font-display text-[34px] leading-none font-bold">{naira(total)}</span>
          <span className="text-[13px] text-muted">{old ? old.sub : 'Today · bank transfer'}</span>
        </div>
        <div className="flex flex-col gap-2">
          {old ? <Line name={old.name} amount={naira(old.amount)} /> : (
            <>
              {BILL_DUE.map((i) => <Line key={i.id} name={i.name} amount={naira(i.full)} />)}
              <Line name={`Paid by ${HMO}`} amount={`−${naira(hmo)}`} />
            </>
          )}
          <Line name="You paid" amount={naira(total)} strong />
        </div>
        <div className="flex justify-between border-t border-dashed border-line pt-3 text-[13px] text-muted">
          <span>{me.firstName} {me.lastName} · {PATIENT_NO}</span>
          <span className="font-mono">{id}</span>
        </div>
      </section>
      <p className="m-0 text-center text-sm text-muted">No need to show this. The lab and pharmacy already see it is paid.</p>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setSaved(true)} className="h-[52px] rounded-2xl bg-indigo font-semibold text-white">{saved ? '✓ Saved' : 'Save picture'}</button>
        <button type="button" onClick={share} className="h-[52px] rounded-2xl border-[1.5px] border-line bg-white font-semibold text-ink">Share</button>
      </div>
    </Screen>
  )
}

const ReceiptPage = () => (API_MODE === 'live' ? <ReceiptLive /> : <ReceiptDemo />)

export default ReceiptPage
