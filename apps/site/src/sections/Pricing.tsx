import { useState } from 'react'

// Example prices from the design. Patients never pay to use Ìlera.
const PLANS = [
  { name: 'Clinic', tag: 'Up to 20 beds', month: 2000, year: 1600, what: 'Booking, records, pharmacy and SMS.', btn: 'Start a pilot', hot: false },
  { name: 'Hospital', tag: 'Most picked', month: 3500, year: 2800, what: 'Everything in Clinic, plus wards, theatre and the call line.', btn: 'Book a demo', hot: true },
  { name: 'Group', tag: '3+ hospitals', month: 0, year: 0, what: 'Ambulances, shared beds and one admin view.', btn: 'Contact sales', hot: false },
]
const naira = (n: number) => `₦${n.toLocaleString('en-NG')}`

const Pricing = ({ book }: { book: string }) => {
  const [yearly, setYearly] = useState(false)
  return (
    <section id="pricing" className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="m-0 font-display text-3xl font-bold tracking-tight md:text-4xl">Priced per bed, in naira.</h2>
        <div role="radiogroup" aria-label="Billing" className="flex rounded-full bg-mist p-1 text-sm font-semibold">
          {([[false, 'Monthly'], [true, 'Yearly · save 20%']] as const).map(([y, l]) => (
            <button key={l} type="button" role="radio" aria-checked={yearly === y} onClick={() => setYearly(y)} className={`h-10 rounded-full px-4 ${yearly === y ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map((p) => {
          const price = yearly ? p.year : p.month
          return (
            <article key={p.name} className={`flex flex-col gap-3 rounded-3xl p-6 ${p.hot ? 'bg-indigo-deep text-white' : 'bg-white'}`}>
              <p className="m-0 flex items-center justify-between"><span className="font-display text-xl font-bold">{p.name}</span><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.hot ? 'bg-kola text-white' : 'bg-mist text-indigo'}`}>{p.tag}</span></p>
              <p className="m-0"><span className="font-display text-4xl font-bold">{price ? naira(price) : 'Talk to us'}</span>{price > 0 && <span className={`block text-sm ${p.hot ? 'text-white/70' : 'text-muted'}`}>per bed, a month</span>}</p>
              <p className={`m-0 flex-1 text-[15px] ${p.hot ? 'text-white/85' : 'text-muted'}`}>{p.what}</p>
              <a href={book} className={`flex h-12 items-center justify-center rounded-2xl font-semibold no-underline ${p.hot ? 'bg-kola text-white' : 'border-[1.5px] border-line text-ink'}`}>{p.btn}</a>
            </article>
          )
        })}
      </div>
      <p className="m-0 text-sm text-muted">Example prices for this design. Patients never pay to use Ìlera.</p>
    </section>
  )
}

export default Pricing
