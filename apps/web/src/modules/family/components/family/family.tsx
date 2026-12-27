import { Link } from 'react-router'
import EmptyState from '@/components/empty-state'
import { EmptyArt, primaryCls } from '@/components/empty-art'
import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import FamilyLive from './family-live'
import { updateDemo, useDemo } from '@/lib/demo/store'
import { FAMILY } from '@/lib/demo/world'

const STATUS_TONE = { stay: 'bg-mist text-indigo', ambulance: 'bg-alarm-soft text-alarm' } as const
const STATUS_LINK = { stay: (id: string) => `/family/${id}/stay`, ambulance: (id: string) => `/family/${id}/ambulance` } as const

const FamilyDemo = () => {
  const { familyAdded } = useDemo()

  if (!familyAdded) {
    return (
      <Screen title="Family" back="/" tabs>
        <EmptyState tone="peach" art={EmptyArt.family} title="Book for the people you care for" body="Add a parent, child or partner, then book visits for them from your phone.">
          <button type="button" onClick={() => updateDemo({ familyAdded: true })} className={primaryCls}>Add someone</button>
          <Link to="/" className="font-semibold text-indigo">Not now</Link>
        </EmptyState>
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

const FamilyPage = () => (API_MODE === 'live' ? <FamilyLive /> : <FamilyDemo />)

export default FamilyPage
