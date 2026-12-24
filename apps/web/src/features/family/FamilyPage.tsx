import { Link } from 'react-router'
import Screen from '../../components/Screen'
import { updateDemo, useDemo } from '../../lib/demo/store'
import { FAMILY } from '../../lib/demo/world'

const STATUS_TONE = { stay: 'bg-mist text-indigo', ambulance: 'bg-alarm-soft text-alarm' } as const
const STATUS_LINK = { stay: (id: string) => `/family/${id}/stay`, ambulance: (id: string) => `/family/${id}/ambulance` } as const

const FamilyPage = () => {
  const { familyAdded } = useDemo()

  if (!familyAdded) {
    return (
      <Screen title="Family" back="/" tabs>
        <section className="mt-6 flex flex-col items-center gap-3 rounded-3xl bg-white px-6 py-10 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-peach text-amber-ink" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11a2.5 2.5 0 1 0 0-5M16 14a5 5 0 0 1 5 6" /></svg>
          </span>
          <h2 className="m-0 font-display text-2xl font-bold">Book for the people you care for</h2>
          <p className="m-0 text-sm text-muted">Add a parent, child or partner, then book visits for them from your phone.</p>
          <button type="button" onClick={() => updateDemo({ familyAdded: true })} className="mt-2 h-[52px] w-full rounded-2xl bg-indigo font-semibold text-white">Add someone</button>
          <Link to="/" className="font-semibold text-indigo">Not now</Link>
        </section>
      </Screen>
    )
  }

  return (
    <Screen title="Family" back="/" tabs>
      <p className="m-0 text-sm text-muted">You can book and follow care for these people.</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {FAMILY.map((m) => {
          const body = (
            <>
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-peach text-sm font-bold text-amber-ink">{m.initials}</span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[15px] font-semibold">{m.name} <span className="font-normal text-muted">· {m.relation}</span></span>
                {m.status
                  ? <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[m.status.kind]}`}>{m.status.text}</span>
                  : <span className="text-[13px] text-muted">No visits right now</span>}
              </span>
            </>
          )
          return (
            <li key={m.id}>
              {m.status
                ? <Link to={STATUS_LINK[m.status.kind](m.id)} className="flex items-center gap-3 rounded-3xl bg-white p-4 text-ink no-underline">{body}</Link>
                : <div className="flex items-center gap-3 rounded-3xl bg-white p-4">{body}</div>}
            </li>
          )
        })}
      </ul>
      <button type="button" className="h-[52px] rounded-2xl border-[1.5px] border-dashed border-line bg-transparent font-semibold text-indigo">+ Add someone</button>
    </Screen>
  )
}

export default FamilyPage
