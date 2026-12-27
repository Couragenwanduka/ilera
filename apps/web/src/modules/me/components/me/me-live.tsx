import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import Screen from '@/components/screen'
import { Label } from '@/components/section'
import { setSession } from '@/modules/auth'
import { useChangeProfile, useProfile } from '../../hooks/use-profile'
import type { Profile, ProfileChange } from '../../types'
import { LANGS } from '../../lib/languages'
import { Row } from './parts'

const field = 'h-12 w-full rounded-2xl border-[1.5px] border-line bg-white px-4 text-base outline-none focus:border-indigo'

const change = (p: Profile): ProfileChange => ({
  phoneNumber: p.phoneNumber, address: p.address, emergencyContactName: p.emergencyContactName, emergencyContactPhone: p.emergencyContactPhone,
  emergencyContactRelationship: p.emergencyContactRelationship, language: p.language, hmo: p.hmo, reminders: p.reminders,
})

const Edit = ({ p, onDone }: { p: Profile; onDone: () => void }) => {
  const save = useChangeProfile()
  const [f, setF] = useState(change(p))
  const set = (k: keyof ProfileChange) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: FormEvent) => { e.preventDefault(); save.mutate({ ...f, hmo: f.hmo?.trim() || null }, { onSuccess: onDone }) }
  const rows: Array<[keyof ProfileChange, string, string]> = [
    ['phoneNumber', 'Phone', 'tel'], ['address', 'Address', 'text'], ['emergencyContactName', 'Emergency contact', 'text'],
    ['emergencyContactRelationship', 'They are your…', 'text'], ['emergencyContactPhone', 'Their phone', 'tel'], ['hmo', 'HMO (if any)', 'text'],
  ]
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
      {rows.map(([k, label, type]) => (
        <label key={k} className="flex flex-col gap-1.5 text-sm font-semibold">{label}
          <input className={field} type={type} value={(f[k] as string | null) ?? ''} onChange={set(k)} required={k !== 'hmo'} />
        </label>
      ))}
      {save.isError && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{save.error.message}</p>}
      <button type="submit" disabled={save.isPending} className="h-12 rounded-2xl bg-indigo font-semibold text-white">{save.isPending ? 'Saving…' : 'Save'}</button>
      <button type="button" onClick={onDone} className="h-10 rounded-2xl font-semibold text-muted">Cancel</button>
    </form>
  )
}

const MeLive = () => {
  const confirm = useConfirm()
  const qc = useQueryClient()
  const profile = useProfile()
  const save = useChangeProfile()
  const [editing, setEditing] = useState(false)
  const signOut = () => { qc.clear(); setSession(null) }

  if (profile.isPending) return <Screen title="Me" tabs><Loading label="Loading your details" /></Screen>
  if (profile.isError) return <Screen title="Me" tabs><ErrorCard title="We could not load your details." body={profile.error.message} /></Screen>
  const p = profile.data
  const quick = (patch: Partial<ProfileChange>) => save.mutate({ ...change(p), ...patch })

  return (
    <Screen title="Me" tabs>
      <section className="flex items-center gap-4 rounded-3xl bg-white p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-peach font-display text-lg font-bold text-amber-ink">{p.firstName[0]}{p.lastName[0]}</span>
        <span className="flex flex-col">
          <span className="font-display text-xl font-bold">{p.firstName} {p.lastName}</span>
          {p.hospitalNumber && <span className="font-mono text-[13px] text-muted">{p.hospitalNumber}</span>}
        </span>
      </section>

      {editing ? <Edit p={p} onDone={() => setEditing(false)} /> : (
        <section className="flex flex-col rounded-3xl bg-white p-5">
          <Row label="Phone" value={p.phoneNumber} />
          <Row label="Address" value={p.address} />
          <Row label="Emergency contact" value={`${p.emergencyContactName} · ${p.emergencyContactRelationship}`} />
          <Row label="HMO" value={p.hmo ?? 'None'} />
          <button type="button" onClick={() => setEditing(true)} className="mt-3 h-11 rounded-xl bg-mist text-sm font-semibold text-indigo">Change my details</button>
        </section>
      )}

      <Label>Language</Label>
      <div role="radiogroup" aria-label="Language" className="grid grid-cols-4 gap-2">
        {LANGS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={p.language === n} disabled={save.isPending} onClick={() => quick({ language: n })}
            className={`h-10 rounded-xl text-[13px] font-semibold ${p.language === n ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{n}</button>
        ))}
      </div>
      {p.language !== 'English' && <p className="m-0 text-[13px] text-muted">Medical text stays in English until a checked translation is ready. Ask a nurse to read it with you.</p>}

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-3xl bg-white p-5">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">SMS reminders</span>
          <span className="text-[13px] text-muted">Visits and medicine</span>
        </span>
        <input type="checkbox" role="switch" checked={p.reminders} disabled={save.isPending} onChange={() => quick({ reminders: !p.reminders })} className="h-6 w-6 accent-indigo" />
      </label>
      {save.isError && !editing && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{save.error.message}</p>}

      <Link to="/messages" className="flex items-center justify-between rounded-3xl bg-white p-4 text-ink no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">Messages</span>
          <span className="text-[13px] text-muted">Write to a doctor you have booked with</span>
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </Link>

      <button type="button" onClick={async () => { if (await confirm({ title: 'Sign out?', body: 'You\'ll need to sign in again.', yes: 'Sign out' })) { signOut() } }} className="h-[52px] rounded-2xl border-[1.5px] border-line bg-white font-semibold text-alarm">Sign out</button>
    </Screen>
  )
}

export default MeLive
