import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import Screen from '@/components/screen'
import { Label } from '@/components/section'
import { useAnswerFamily, useAskFamily, useEndFamily, useFamily, useFamilyAccess } from '../../hooks/use-family'
import type { Access, Link as FamilyLink } from '../../types'

const field = 'h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-4 text-base outline-none focus:border-indigo'
const initials = (n: string) => n.split(' ').map((p) => p[0]).join('').slice(0, 2)

const Ask = ({ onDone }: { onDone: () => void }) => {
  const ask = useAskFamily()
  const [f, setF] = useState({ hospitalNumber: '', dateOfBirth: '', relation: '' })
  const submit = (e: FormEvent) => { e.preventDefault(); ask.mutate({ ...f, hospitalNumber: f.hospitalNumber.trim() }, { onSuccess: onDone }) }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      <span className="text-sm text-muted">They get a request in their own app and say yes. For a young child, or someone who can't use the app, ask at the front desk.</span>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Their hospital number
        <input className={`${field} font-mono uppercase`} placeholder="PT-00000" value={f.hospitalNumber} onChange={(e) => setF({ ...f, hospitalNumber: e.target.value })} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Their date of birth
        <input className={field} type="date" value={f.dateOfBirth} onChange={(e) => setF({ ...f, dateOfBirth: e.target.value })} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">They are your…
        <input className={field} placeholder="Mother, son, partner" value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })} required />
      </label>
      {ask.isError && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{ask.error.message}</p>}
      <button type="submit" disabled={ask.isPending} className="h-12 rounded-2xl bg-indigo font-semibold text-white">{ask.isPending ? 'Sending…' : 'Send the request'}</button>
      <button type="button" onClick={onDone} className="h-10 rounded-2xl font-semibold text-muted">Cancel</button>
    </form>
  )
}

const ACCESS: { key: keyof Access; label: string; hint: string }[] = [
  { key: 'visits', label: 'Visits', hint: 'Book, change and cancel' },
  { key: 'bill', label: 'Bill', hint: 'See it and pay' },
  { key: 'stay', label: 'Hospital stay', hint: 'Ward, bed and day' },
  { key: 'ambulance', label: 'Ambulance', hint: 'Call one, book a trip, follow it' },
]

const shared = (a: Access) => ACCESS.filter((x) => a[x.key]).map((x) => x.label.toLowerCase())

/** The person acted for chooses what is shared. Results, notes and consents never are. */
const AccessSwitches = ({ l }: { l: FamilyLink }) => {
  const set = useFamilyAccess()
  return (
    <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
      <legend className="mb-1 p-0 text-[13px] text-muted">What {l.name.split(' ')[0]} can do for you. Never your results, notes or consents.</legend>
      {ACCESS.map((x) => (
        <label key={x.key} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-paper px-3 py-2">
          <span className="flex flex-col"><span className="text-sm font-semibold">{x.label}</span><span className="text-xs text-muted">{x.hint}</span></span>
          <input type="checkbox" role="switch" className="h-5 w-5 accent-indigo" checked={l.access[x.key]} disabled={set.isPending}
            onChange={() => set.mutate({ id: l.id, access: { ...l.access, [x.key]: !l.access[x.key] } })} />
        </label>
      ))}
      {set.isError && <p role="alert" className="m-0 text-sm text-alarm">! {set.error.message} Nothing changed.</p>}
    </fieldset>
  )
}

const Person = ({ l, children }: { l: FamilyLink; children?: React.ReactNode }) => (
  <li className="flex flex-col gap-3 rounded-3xl bg-white p-4">
    <span className="flex items-center gap-3">
      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-peach text-sm font-bold text-amber-ink">{initials(l.name)}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-[15px] font-semibold">{l.name} <span className="font-normal text-muted">· {l.relation}</span></span>
        {l.ambulanceOnTheWay && <span className="self-start rounded-full bg-alarm-soft px-2.5 py-0.5 text-xs font-semibold text-alarm">Ambulance on the way</span>}
        {l.stay && <span className="self-start rounded-full bg-mist px-2.5 py-0.5 text-xs font-semibold text-indigo">In hospital · {l.stay}</span>}
        {l.status === 'ASKED' && <span className="text-[13px] text-muted">Waiting for them to say yes</span>}
      </span>
    </span>
    {children}
  </li>
)

const FamilyLive = () => {
  const confirm = useConfirm()
  const family = useFamily()
  const answer = useAnswerFamily()
  const end = useEndFamily()
  const [adding, setAdding] = useState(false)

  if (family.isPending) return <Screen title="Family" back="/" tabs><Loading label="Loading your family" /></Screen>
  if (family.isError) return <Screen title="Family" back="/" tabs><ErrorCard title="We could not load your family." body={family.error.message} /></Screen>
  const f = family.data
  const stop = async (l: FamilyLink, mine: boolean) => {
    if (await confirm({ title: mine ? `Stop acting for ${l.name}?` : `Stop ${l.name} acting for you?`, body: 'Either of you can ask again later.', yes: 'Stop' })) end.mutate(l.id)
  }
  const small = 'h-10 flex-1 rounded-xl text-sm font-semibold'

  return (
    <Screen title="Family" back="/" tabs>
      {f.waitingForMe.length > 0 && (
        <>
          <Label>Asking to act for you</Label>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {f.waitingForMe.map((l) => (
              <Person key={l.id} l={l}>
                <span className="text-[13px] text-muted">They could book and cancel your visits, see and pay your bill, and follow a stay or an ambulance. After you say yes, you can turn any of these off. Never your results, notes or consents.</span>
                <span className="flex gap-2">
                  <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: l.id, yes: true })} className={`${small} bg-indigo text-white`}>Yes</button>
                  <button type="button" disabled={answer.isPending} onClick={() => answer.mutate({ id: l.id, yes: false })} className={`${small} bg-mist text-indigo`}>No</button>
                </span>
              </Person>
            ))}
          </ul>
        </>
      )}

      <Label>People you act for</Label>
      {f.iActFor.length === 0 && !adding && <p className="m-0 text-sm text-muted">Add a parent, child or partner, then book visits for them from your phone.</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {f.iActFor.map((l) => (
          <Person key={l.id} l={l}>
            <span className="text-[13px] text-muted">{shared(l.access).length ? `Shared with you: ${shared(l.access).join(', ')}.` : 'They have not shared anything with you right now.'}</span>
            <span className="flex flex-wrap gap-2">
              {l.stay && <Link to={`/family/${l.personId}/stay`} className={`${small} flex items-center justify-center bg-mist text-indigo no-underline`}>Their stay</Link>}
              {l.ambulanceOnTheWay && <Link to={`/family/${l.personId}/ambulance`} className={`${small} flex items-center justify-center bg-alarm text-white no-underline`}>Follow the ambulance</Link>}
              {l.access.bill && <Link to={`/family/${l.personId}/bill`} className={`${small} flex items-center justify-center bg-mist text-indigo no-underline`}>Their bill</Link>}
              <button type="button" onClick={() => void stop(l, true)} className={`${small} bg-white text-muted`}>Stop</button>
            </span>
          </Person>
        ))}
      </ul>
      {adding ? <Ask onDone={() => setAdding(false)} /> : (
        <button type="button" onClick={() => setAdding(true)} className="h-[52px] rounded-2xl border-[1.5px] border-dashed border-line bg-transparent font-semibold text-indigo">+ Add someone</button>
      )}

      {f.actForMe.length > 0 && (
        <>
          <Label>Acting for you</Label>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {f.actForMe.map((l) => (
              <Person key={l.id} l={l}>
                <AccessSwitches l={l} />
                <button type="button" onClick={() => void stop(l, false)} className={`${small} bg-mist text-indigo`}>Stop them acting for me</button>
              </Person>
            ))}
          </ul>
        </>
      )}
      {end.isError && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{end.error.message}</p>}
    </Screen>
  )
}

export default FamilyLive
