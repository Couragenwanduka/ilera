import { useState } from 'react'
import { API_MODE } from '../../lib/config'
import PayLive from './live/PayLive'
import { Link, Navigate, useLocation } from 'react-router'
import Screen from '../../components/Screen'
import Segmented from '../../components/Segmented'
import { updateDemo, useDemo } from '../../lib/demo/store'
import { naira, useConfirm } from '@ilera/ui'

// Demo only: no money moves. Card payments would finish on Paystack's own
// page, so this app never sees a card number.
const DEMO_ACCOUNT = '0000 000 000'

const PayDemo = () => {
  const confirm = useConfirm()
  const { paid } = useDemo()
  const amount = (useLocation().state as { amount?: number } | null)?.amount ?? 14000
  const [how, setHow] = useState<'transfer' | 'card'>('transfer')
  const [step, setStep] = useState<'choose' | 'wait' | 'done'>(paid ? 'done' : 'choose')
  const [copied, setCopied] = useState(false)
  if (paid && step === 'choose') return <Navigate to="/bill" replace />

  const copy = async () => {
    try { await navigator.clipboard.writeText(DEMO_ACCOUNT.replace(/\s/g, '')) } catch { /* the number is on screen */ }
    setCopied(true)
  }
  const main = () => {
    if (step === 'choose') setStep('wait')
    else if (step === 'wait') { updateDemo({ paid: true, paidAt: new Date().toISOString() }); setStep('done') }
  }

  return (
    <Screen title="Pay" back={step === 'done' ? undefined : '/bill'}
      footer={step === 'done' ? (
        <div className="grid gap-2">
          <Link to="/bill" className="flex h-14 items-center justify-center rounded-2xl bg-indigo text-[17px] font-semibold text-white no-underline">Back to my bill</Link>
          <Link to="/bill/receipt/RC-20914" className="flex h-12 items-center justify-center rounded-2xl font-semibold text-indigo no-underline">See the receipt</Link>
        </div>
      ) : (
        <button type="button" onClick={async () => { if (step === 'wait' || await confirm({ title: how === 'transfer' ? 'Have you sent it?' : `Pay ${naira(amount)} on Paystack?`, body: how === 'transfer' ? 'Only say yes once the transfer has left your bank.' : undefined, yes: how === 'transfer' ? "Yes, I've sent it" : 'Pay' })) { main() } }}
          className={`h-14 w-full rounded-2xl text-[17px] font-semibold ${step === 'wait' ? 'border-[1.5px] border-line bg-white text-indigo' : 'bg-indigo text-white'}`}>
          {step === 'wait' ? 'Check again' : how === 'transfer' ? "I've sent it" : `Pay ${naira(amount)} on Paystack`}
        </button>
      )}>
      <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
        <span className="text-[13px] text-muted">Paying</span>
        <span className="text-[15px] font-semibold">ECG test and medicines</span>
        <span className="font-display text-[32px] leading-none font-bold">{naira(amount)}</span>
      </section>

      {step === 'choose' && (
        <>
          <Segmented label="How to pay" value={how} onChange={setHow} options={[['transfer', 'Bank transfer'], ['card', 'Card']]} />
          {how === 'transfer' ? (
            <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <span className="text-sm text-muted">Send exactly {naira(amount)} to</span>
              <span className="flex items-center justify-between gap-3">
                <span className="font-mono text-2xl tracking-wider">{DEMO_ACCOUNT}</span>
                <button type="button" onClick={copy} className="h-10 rounded-xl bg-mist px-3 text-sm font-semibold text-indigo">{copied ? '✓ Copied' : 'Copy'}</button>
              </span>
              <span className="text-[13px] text-muted">Demo Bank · Obioma Specialist Hospital</span>
              <span className="rounded-xl bg-amber px-3 py-2 text-[13px] text-amber-ink">This account is only for this bill. It works for 30 minutes.</span>
            </section>
          ) : (
            <section className="flex flex-col gap-2 rounded-3xl bg-white p-5">
              <span className="text-[15px] font-semibold">You finish on Paystack's secure page</span>
              <span className="text-sm text-muted">Ìlera never sees your card number. Your bank may send a code to your phone.</span>
            </section>
          )}
        </>
      )}

      {step === 'wait' && (
        <section role="status" className="flex flex-col gap-2 rounded-3xl bg-amber p-5 text-amber-ink">
          <span className="text-xs font-bold tracking-wide">WAITING</span>
          <span className="font-display text-xl font-bold">Waiting for your bank</span>
          <span className="text-sm">Most transfers show up in under 2 minutes. You can close the app; we will text you.</span>
          <span className="text-sm font-semibold">✓ You will not be charged twice.</span>
        </section>
      )}

      {step === 'done' && (
        <section role="status" className="flex flex-col items-center gap-2 rounded-3xl bg-white p-6 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-safe text-3xl text-safe-ink" aria-hidden="true">✓</span>
          <span className="font-display text-2xl font-bold">Paid, {naira(amount)}</span>
          <span className="text-sm text-muted">The lab and the pharmacy can see it now. Go to the lab first.</span>
        </section>
      )}
    </Screen>
  )
}

const PayPage = () => (API_MODE === 'live' ? <PayLive /> : <PayDemo />)

export default PayPage
