import { ErrorCard, Loading } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { useAddHospital, useChangeHospital, useHospitals } from '../../hooks/use-ambulance'
import type { Hospital, NewHospital } from '../../types'

const EMPTY: NewHospital = { name: '', phone: '', offers: '', note: '', active: true }

const HospitalForm = ({ start, onDone }: { start: Hospital | null; onDone: () => void }) => {
  const add = useAddHospital()
  const change = useChangeHospital()
  const [f, setF] = useState<NewHospital>(() => (start ? { ...start, phone: start.phone ?? '', note: start.note ?? '' } : EMPTY))
  const busy = add.isPending || change.isPending
  const err = add.error ?? change.error
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const h = { ...f, name: f.name.trim(), offers: f.offers.trim(), phone: f.phone?.trim() || null, note: f.note?.trim() || null }
    if (start) change.mutate({ id: start.id, ...h }, { onSuccess: onDone })
    else add.mutate(h, { onSuccess: onDone })
  }
  return (
    <Panel label={start ? `Change ${start.name}` : 'Add a hospital'}>
      <Title>{start ? `Change ${start.name}` : 'Add a hospital'}</Title>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">Name<input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={120} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Phone for the emergency team<input type="tel" className={inputCls} value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={30} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">What they can take<input className={inputCls} value={f.offers} onChange={(e) => setF({ ...f, offers: e.target.value })} required maxLength={300} placeholder="e.g. Burns unit, children's intensive care" /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold md:col-span-2">Note for the crew (optional)<input className={inputCls} value={f.note ?? ''} onChange={(e) => setF({ ...f, note: e.target.value })} maxLength={300} placeholder="e.g. Call before you leave the scene" /></label>
        {err && <div className="md:col-span-2"><Note tone="alarm">{err.message}</Note></div>}
        <div className="flex gap-2 md:col-span-2">
          <button type="submit" className={btn.primary} disabled={busy}>{busy ? 'Saving…' : start ? 'Save' : 'Add'}</button>
          <button type="button" className={btn.secondary} onClick={onDone}>Cancel</button>
        </div>
      </form>
    </Panel>
  )
}

// Other hospitals a van can take someone to, shown to the crew and the control room.
const HospitalsLive = () => {
  const list = useHospitals()
  const change = useChangeHospital()
  const [editing, setEditing] = useState<Hospital | 'new' | null>(null)
  if (list.isPending) return <Loading label="Loading hospitals" />
  if (list.isError) return <ErrorCard title="We could not load the hospitals." body={list.error.message} />
  const on = list.data.filter((h) => h.active).length
  return (
    <>
      <PageHead kicker={`${on} shown to ambulance crews`} title="Other hospitals"
        right={editing ? null : <button type="button" className={btn.primary} onClick={() => setEditing('new')}>Add a hospital</button>} />
      {editing && <HospitalForm key={editing === 'new' ? 'new' : editing.id} start={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      {change.isError && !editing && <Note tone="alarm">{change.error.message}</Note>}
      <ul className="grid gap-3 md:grid-cols-2">
        {list.data.map((h) => (
          <li key={h.id} className={`panel flex flex-col gap-1.5 p-4 ${h.active ? '' : 'opacity-60'}`}>
            <span className="flex items-center justify-between gap-2"><span className="font-display text-lg font-bold">{h.name}</span>{h.active ? <Pill tone="safe">Shown</Pill> : <Pill>Hidden</Pill>}</span>
            <span className="text-sm">{h.offers}</span>
            {h.phone && <span className="font-mono text-sm">{h.phone}</span>}
            {h.note && <span className="sub text-[13px]">{h.note}</span>}
            <span className="mt-1 flex gap-1.5">
              <button type="button" className={btn.small} onClick={() => setEditing(h)}>Change</button>
              <button type="button" className={btn.small} disabled={change.isPending} onClick={() => change.mutate({ ...h, active: !h.active })}>{h.active ? 'Hide from crews' : 'Show to crews'}</button>
            </span>
          </li>
        ))}
        {!list.data.length && <li className="sub text-sm">No other hospitals yet. Add the ones your vans take people to.</li>}
      </ul>
    </>
  )
}

export default HospitalsLive
