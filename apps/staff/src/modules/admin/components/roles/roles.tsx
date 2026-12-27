import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import RolesLive from './roles-live'

const ROLES = ['Patient', 'Doctor', 'Nurse', 'Pharmacist', 'Admin']
// 1 yes, 0 no, 'L1'/'L0' locked yes/no, or a word for a limited yes.
type Cell = 0 | 1 | 'L0' | 'L1' | string
const RULES: Array<[string, string, string, Cell[]]> = [
  ['book', 'Book a visit', 'for themselves or a family member', [1, 0, 1, 0, 1]], ['walk', 'Add a walk-in', 'at the front desk', ['L0', 0, 1, 0, 1]],
  ['vitals', 'Record vitals', '', ['Home', 1, 1, 'L0', 'L0']], ['read', 'Read medical records', '', ['Own', 1, 1, 'Meds', 'L0']],
  ['write', 'Write a visit note', '', ['L0', 'L1', 0, 'L0', 'L0']], ['rx', 'Prescribe medicine', '', ['L0', 'L1', 'L0', 'L0', 'L0']],
  ['give', 'Hand out medicine', 'at the pharmacy window', ['L0', 'L0', 'L0', 'L1', 'L0']], ['ward', 'Give medicine on the ward', 'after a wristband scan', ['L0', 0, 'L1', 0, 'L0']],
  ['results', 'Send results to patients', 'after sign-off', ['L0', 1, 0, 'L0', 'L0']], ['staff', 'Add staff, rooms, departments', '', ['L0', 'L0', 'L0', 'L0', 'L1']],
]

const RolesDemo = () => {
  const confirm = useConfirm()
  const [v, setV] = useState<Record<string, boolean>>({})
  const [last, setLast] = useState<[string, string, boolean] | null>(null)
  return (
    <>
      <PageHead kicker="What each role can see and do" title="Roles and access" />
      <div className="grid gap-5 2xl:grid-cols-[1fr_300px]">
        <Panel label="Who can do what" className="overflow-hidden p-0!">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs"><th scope="col" className="px-4 py-3 font-semibold">Can they…</th>{ROLES.map((r) => <th key={r} scope="col" className="px-2 py-3 text-center font-semibold">{r}</th>)}</tr></thead>
              <tbody>
                {RULES.map(([id, label, note, cells]) => (
                  <tr key={id} className="border-t border-rule">
                    <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{label}</span>{note && <span className="sub text-xs font-normal">{note}</span>}</th>
                    {cells.map((d, i) => {
                      const locked = d === 'L0' || d === 'L1'
                      const word = typeof d === 'string' && !locked ? d : null
                      const key = id + i
                      const on = locked ? d === 'L1' : word ? true : key in v ? v[key] : d === 1
                      const text = locked ? (on ? '🔒 Yes' : '🔒 No') : word ?? (on ? 'Yes' : 'No')
                      return (
                        <td key={i} className="px-2 py-2 text-center">
                          <button type="button" role="switch" aria-checked={on} aria-disabled={locked || !!word} aria-label={`${ROLES[i]}: ${label}, ${on ? 'yes' : 'no'}${locked ? ', locked' : ''}`}
                            onClick={async () => { if (locked || word || await confirm({ title: on ? 'Take this away?' : 'Give this access?', body: `${ROLES[i]}: ${label}`, yes: on ? 'Take it away' : 'Give it' })) { if (locked || word) return; setV({ ...v, [key]: !on }); setLast([ROLES[i], label, !on]) } }}
                            className={`h-8 min-w-16 rounded-full px-2.5 text-xs font-semibold ${locked ? `cursor-not-allowed ${on ? 'text-accent' : 'text-muted'}` : word ? 'cursor-default bg-accent-soft text-accent' : on ? 'bg-accent text-white' : 'border border-line bg-white text-muted'}`}>{text}</button>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <div className="grid gap-4 self-start md:grid-cols-3 2xl:grid-cols-1">
          <Panel label="Locked for safety"><Title>Locked for safety</Title><p className="text-sm">Boxes with a lock can't be changed here. Only doctors prescribe. Only pharmacists hand out medicine. Admin never reads medical records.</p></Panel>
          <Panel label="Last change">
            <p className="font-semibold" role="status">{last ? 'Changed just now' : 'No changes yet'}</p>
            <p className="sub text-sm">{last ? `${last[0]}: "${last[1]}" is now ${last[2] ? 'on' : 'off'}. Saved in the activity log with your name.` : 'Tap a Yes or No to change it. Every change is saved in the activity log.'}</p>
          </Panel>
          <Panel label="Emergency access">
            <Title>Emergency access</Title>
            <p className="text-sm">A nurse can open any record in an emergency. They must give a reason, and it shows in the activity log.</p>
            <Link to="/admin/activity" className="text-sm font-semibold text-accent">See the log →</Link>
          </Panel>
        </div>
      </div>
    </>
  )
}

const RolesPage = () => (isLive ? <RolesLive /> : <RolesDemo />)

export default RolesPage
