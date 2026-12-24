import { Adire } from '@ilera/ui'
import { useState } from 'react'
import Screen from '../../components/Screen'

const STEPS = [
  { label: 'Bring your ID to the front desk', sub: 'Ground floor. Your NIN card or passport.', now: true },
  { label: 'Sign the release form', sub: 'At the desk, with Mrs Adeyemi', now: false },
  { label: 'Your father is released by 12:00', sub: 'In time for burial today', now: false },
]

// For a family after a patient dies. Calm, no slang, no money asks.
// Shown here as another family's screen (see "Moments" in the Me tab).
const LossPage = () => {
  const [got, setGot] = useState(false)
  return (
    <Screen title="For the family" back="/me"
      footer={(
        <div className="grid gap-2">
          <button type="button" onClick={() => setGot(true)}
            className={`h-14 rounded-2xl text-base font-semibold ${got ? 'border-[1.5px] border-indigo bg-white text-indigo' : 'bg-indigo text-white'}`}>
            {got ? '✓ Saved to your phone' : 'Get the death certificate'}
          </button>
          <button type="button" className="h-12 rounded-2xl font-semibold text-indigo">Talk to Mrs Adeyemi, patient support</button>
        </div>
      )}>
      <section className="relative flex flex-col gap-2 overflow-hidden rounded-3xl bg-indigo-deep p-6 text-white">
        <Adire color="#3846A8" opacity={0.55} />
        <span className="relative font-display text-[28px] leading-tight font-bold">We are so sorry, Musa.</span>
        <span className="relative text-[15px] leading-relaxed text-soft">Your father, Alhaji Bello Garba, died at 04:12 this morning. Dr Okafor and Nurse Bisi were with him.</span>
      </section>
      <h2 className="m-0 px-1 text-[13px] font-semibold text-muted">What happens next</h2>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {STEPS.map((s, i) => (
          <li key={s.label} className="flex gap-3 rounded-2xl bg-white p-4">
            <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[13px] font-bold ${s.now ? 'bg-indigo text-white' : 'border-[1.5px] border-line text-muted'}`}>{i + 1}</span>
            <span className="flex flex-col"><span className="text-[15px] font-semibold">{s.label}</span><span className="text-[13px] text-muted">{s.sub}</span></span>
          </li>
        ))}
      </ol>
      <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
        <span className="text-[15px] font-semibold">The bill can wait</span>
        <span className="text-sm text-muted">Nothing is needed today. We will call you in 7 days, after the burial.</span>
      </section>
      <p className="m-0 text-center text-[13px] text-muted">His visits and reminders have stopped. You will get no messages meant for him.</p>
    </Screen>
  )
}

export default LossPage
