import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { PageHead, Panel, Pill } from '@/components/ui'
import { isLive } from '@/lib/config'
import StaffLive from './staff-list-live'

type Row = { name: string; role: 'Doctor' | 'Nurse' | 'Pharmacist' | 'Admin'; dept: string; today: string; access: string }
const ROWS: Row[] = [
  { name: 'Dr Adaeze Okafor', role: 'Doctor', dept: 'Heart', today: 'On duty · Room 3B', access: 'Records, prescribe' },
  { name: 'Dr Chidi Nwachukwu', role: 'Doctor', dept: 'General', today: 'On duty · Room 3A', access: 'Records, prescribe' },
  { name: 'Dr Tunde Bello', role: 'Doctor', dept: 'Heart rehab', today: 'Off until 14:00', access: 'Records, prescribe' },
  { name: 'Funke Ade', role: 'Nurse', dept: 'Heart · Ward 2', today: 'Day shift 07–19', access: 'Vitals, ward, medicine rounds' },
  { name: 'Kemi Balogun', role: 'Nurse', dept: 'Ward 2', today: 'Night shift 19–07', access: 'Vitals, ward, medicine rounds' },
  { name: 'Sani Garba', role: 'Pharmacist', dept: 'Pharmacy', today: 'On duty · window', access: 'Medicines only' },
  { name: 'Ifeoma Chukwu', role: 'Nurse', dept: 'Children', today: 'Invite sent · not joined', access: 'Starts Monday' },
  { name: 'Toyin Bello', role: 'Admin', dept: 'Operations', today: 'On duty', access: 'Staff, rooms, bookings' },
]
const TABS: Array<['all' | Row['role'], string, number]> = [['all', 'All', 61], ['Doctor', 'Doctors', 22], ['Nurse', 'Nurses', 29], ['Pharmacist', 'Pharmacists', 6], ['Admin', 'Admin', 4]]
const STATS: Array<[string, string]> = [['22', 'doctors'], ['29', 'nurses'], ['6', 'pharmacists'], ['1', 'night shift short']]

const StaffDemo = () => {
  const confirm = useConfirm()
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all')
  const [covered, setCovered] = useState(false)
  const [resent, setResent] = useState(false)
  const rows = ROWS.filter((r) => tab === 'all' || r.role === tab)

  return (
    <>
      <PageHead kicker="61 people · 2 invites waiting" title="Staff" right={<><button type="button" className={btn.secondary} onClick={async () => { if (resent || await confirm({ title: 'Send the 2 invites again?', yes: 'Send' })) { setResent(true) } }}>{resent ? "✓ Invites sent again" : "Send the 2 invites again"}</button><Link to="/admin/staff/add" className={btn.primary}>Add a doctor</Link></>} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(([n, l], i) => <div key={l} className={`panel p-4 ${i === 3 && !covered ? 'ring-2 ring-kola' : ''}`}><dd className={`font-display text-[28px] font-bold ${i === 3 && !covered ? 'text-[#8A3F0E]' : ''}`}>{i === 3 && covered ? '0' : n}</dd><dt className="sub text-sm">{l}</dt>
          {i === 3 && <button type="button" className="mt-1 text-sm font-semibold text-accent" onClick={async () => { if (covered || await confirm({ title: 'Ask Nurse Ada Eze to cover?', body: 'She covers Ward 2 tonight.', yes: 'Ask her' })) { setCovered(!covered) } }}>{covered ? '✓ Nurse Ada Eze covers Ward 2 tonight' : 'Find cover'}</button>}</div>)}
      </dl>
      <div role="tablist" aria-label="Staff" className="flex flex-wrap gap-1.5">
        {TABS.map(([k, l, n]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-10 rounded-full px-4 text-sm ${tab === k ? 'bg-accent font-semibold text-white' : 'bg-white text-ink shadow-sm'}`}>{l} · {n}</button>)}
      </div>
      <Panel label="Staff list" className="overflow-hidden p-0!">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Name', 'Role', 'Department', 'Today', 'Access'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-t border-rule">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">{r.name}</th>
                  <td className="px-4 py-3">{r.role}</td>
                  <td className="px-4 py-3">{r.dept}</td>
                  <td className="px-4 py-3">{r.today.startsWith('Invite') ? <span className="flex items-center gap-2"><Pill tone="kola">Not joined</Pill><button type="button" className="text-sm font-semibold text-accent" onClick={async () => { if (resent || await confirm({ title: 'Send the invite again?', yes: 'Send' })) { setResent(!resent) } }}>{resent ? '✓ Sent again' : 'Send again'}</button></span> : r.today.startsWith('Off') ? <span className="sub">{r.today}</span> : r.today}</td>
                  <td className="sub px-4 py-3">{r.access}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub border-t border-rule px-4 py-3 text-[13px]">Showing {rows.length} of {TABS.find((t) => t[0] === tab)![2]}. Access comes from each role, set in Roles and access.</p>
      </Panel>
    </>
  )
}

const StaffPage = () => (isLive ? <StaffLive /> : <StaffDemo />)

export default StaffPage
