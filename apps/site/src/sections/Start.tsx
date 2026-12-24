// How a hospital starts. Replaces the price plans: hospitals ask about safety and rollout first.
const STEPS: Array<[string, string]> = [
  ['We come to your wards.', 'A day with your nurses, doctors and front desk, to see how the hospital really runs.'],
  ['One ward and its clinic first.', 'Each shift is shown it on the job, at the bedside, not in a classroom.'],
  ['Then pharmacy, theatre and the vans.', 'Only when your team is ready. Paper keeps working until then.'],
]
const ASKED = ['Works with SMS and USSD', 'NHIA and HMO claims', 'Nigeria Data Protection Act', 'Runs on 3G', '5 languages']

const Start = ({ talk }: { talk: string }) => (
  <section id="start" className="bg-white">
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 lg:px-8 py-16 md:grid-cols-[1.2fr_1fr]">
      <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-xs tracking-widest text-indigo">GETTING STARTED</span>
          <h2 className="m-0 font-display text-3xl font-bold md:text-4xl">How we start at your hospital.</h2>
        </div>
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {STEPS.map(([h, b], i) => (
            <li key={h} className="flex gap-4 rounded-2xl bg-paper p-4">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-indigo font-semibold text-white">{i + 1}</span>
              <span className="flex flex-col gap-0.5"><span className="font-semibold">{h}</span><span className="text-[15px] text-muted">{b}</span></span>
            </li>
          ))}
        </ol>
        <a href={talk} className="flex h-13 items-center self-start rounded-2xl bg-indigo px-6 font-semibold text-white no-underline">Talk to us</a>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="m-0 font-display text-xl font-bold">What hospitals ask us first</h3>
        <ul className="m-0 flex list-none flex-col p-0">
          {ASKED.map((a) => <li key={a} className="flex items-center gap-3 border-t border-line py-3"><span aria-hidden="true" className="text-safe-ink">✓</span>{a}</li>)}
        </ul>
        <p className="m-0 rounded-2xl bg-mist p-4 text-[15px]"><span className="font-semibold">Priced per bed, in naira.</span> Patients never pay to use Ìlera.</p>
      </div>
    </div>
  </section>
)

export default Start
