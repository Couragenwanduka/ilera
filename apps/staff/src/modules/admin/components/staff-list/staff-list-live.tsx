import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { useAddPerson, usePeople, useSetActive, useSetupCode } from '../../hooks/use-admin'
import type { NewPerson, Person, SetupCode, StaffRole } from '../../types'
import SetupCodeNote from '../setup-code-note'

const ROLE: Record<StaffRole, string> = { DOCTOR: 'Doctor', NURSE: 'Nurse', PHARMACIST: 'Pharmacist', CREW: 'Ambulance crew', LAB: 'Lab', ADMIN: 'Admin' }
const ADDABLE: StaffRole[] = ['NURSE', 'PHARMACIST', 'CREW', 'LAB']

const AddForm = ({ onDone }: { onDone: (p: Person, s: SetupCode) => void }) => {
  const add = useAddPerson()
  const [f, setF] = useState<NewPerson>({ firstName: '', lastName: '', role: 'NURSE', unit: '', email: '', phone: '' })
  const set = (k: keyof NewPerson) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const submit = (e: FormEvent) => { e.preventDefault(); add.mutate(f, { onSuccess: (r) => onDone(r.person, r.setup) }) }
  return (
    <Panel label="Add someone">
      <Title right={<Link to="/admin/staff/add" className="text-sm font-semibold text-accent">Adding a doctor?</Link>}>Add someone</Title>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">First name<input className={inputCls} value={f.firstName} onChange={set('firstName')} required maxLength={80} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Last name<input className={inputCls} value={f.lastName} onChange={set('lastName')} required maxLength={80} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Role
          <select className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as StaffRole })}>{ADDABLE.map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}</select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Where they work<input className={inputCls} value={f.unit} onChange={set('unit')} required maxLength={120} placeholder="e.g. Ward 2" /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Email<input type="email" className={inputCls} value={f.email} onChange={set('email')} required maxLength={200} /></label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Phone<input type="tel" className={inputCls} value={f.phone} onChange={set('phone')} required maxLength={30} /></label>
        {add.isError && <div className="md:col-span-3"><Note tone="alarm">{add.error.message}</Note></div>}
        <button type="submit" className={`${btn.primary} md:col-span-3`} disabled={add.isPending}>{add.isPending ? 'Adding…' : 'Add and make a setup code'}</button>
      </form>
    </Panel>
  )
}

// Everyone on staff in one list. New people get a one-time code and choose their own PIN.
const StaffLive = () => {
  const confirm = useConfirm()
  const people = usePeople()
  const code = useSetupCode()
  const active = useSetActive()
  const [tab, setTab] = useState<StaffRole | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const [shown, setShown] = useState<{ name: string; s: SetupCode } | null>(null)
  if (people.isPending) return <Loading label="Loading staff" />
  if (people.isError) return <ErrorCard title="We could not load staff." body={people.error.message} />
  const d = people.data
  const rows = d.people.filter((p) => tab === 'all' || p.role === tab)
  const err = code.error ?? active.error

  return (
    <>
      <PageHead kicker={`${d.people.length} people · ${d.notJoined} not joined yet`} title="Staff"
        right={<button type="button" className={btn.primary} aria-expanded={adding} onClick={() => setAdding(!adding)}>Add someone</button>} />
      {adding && <AddForm onDone={(p, s) => { setAdding(false); setShown({ name: p.name, s }) }} />}
      {shown && <SetupCodeNote s={shown.s} name={shown.name} />}
      {err && <Note tone="alarm">{err.message}</Note>}
      <div role="tablist" aria-label="Staff" className="flex flex-wrap gap-1.5">
        {(['all', ...Object.keys(ROLE)] as Array<StaffRole | 'all'>).map((k) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-10 rounded-full px-4 text-sm ${tab === k ? 'bg-ink font-semibold text-white' : 'chip'}`}>
            {k === 'all' ? 'All' : ROLE[k]} <span className="font-mono text-xs opacity-75">{k === 'all' ? d.people.length : d.byRole[k] ?? 0}</span>
          </button>
        ))}
      </div>
      <Panel label="Staff list" className="overflow-hidden p-0!">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Name', 'Role', 'Where', 'Today', 'Sign-in', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={`${p.role}-${p.id}`} className={`border-t border-rule ${p.active ? '' : 'opacity-60'}`}>
                  <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{p.name}</span>{p.staffNumber && <span className="sub font-mono text-xs font-normal">{p.staffNumber}</span>}</th>
                  <td className="px-4 py-3">{ROLE[p.role] ?? p.role}</td>
                  <td className="px-4 py-3">{p.unit ?? '—'}</td>
                  <td className="sub px-4 py-3">{p.today ?? '—'}</td>
                  <td className="px-4 py-3">{!p.active ? <Pill>Off</Pill> : p.joined ? <Pill tone="safe">Has a PIN</Pill> : p.setupCodeUntil ? <Pill tone="kola">Code sent</Pill> : <Pill tone="kola">Not joined</Pill>}</td>
                  <td className="px-4 py-3">
                    <span className="flex justify-end gap-1.5">
                      {p.active && <button type="button" className={btn.small} disabled={code.isPending}
                        onClick={async () => { if (await confirm({ title: `New setup code for ${p.name}?`, body: p.joined ? 'Their PIN stops working until they choose a new one.' : 'Any older code stops working.', yes: 'Make a code' })) code.mutate({ role: p.role, id: p.id }, { onSuccess: (s) => setShown({ name: p.name, s }) }) }}>
                        {p.joined ? 'Reset PIN' : 'Setup code'}
                      </button>}
                      {p.role !== 'DOCTOR' && p.role !== 'ADMIN' && <button type="button" className={btn.small} disabled={active.isPending}
                        onClick={async () => { if (p.active ? await confirm({ title: `Turn off ${p.name}'s account?`, body: 'They can no longer sign in. You can turn it back on.', yes: 'Turn off', tone: 'alarm' }) : true) active.mutate({ id: p.id, on: !p.active }) }}>
                        {p.active ? 'Turn off' : 'Turn on'}
                      </button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}

export default StaffLive
