import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { PageHead, Panel, Pill, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import ActivityLive from './activity-live'

type Kind = 'records' | 'medicine' | 'access' | 'other'
type Row = { at: string; who: string; role: string; what: string; patient: string; from: string; kind: Kind; review?: string }
const ROWS: Row[] = [
  { at: '11:30', who: 'Sani Garba', role: 'Pharmacist', what: 'Checked RX-3390 again, passed', patient: 'Bola Adeyemi', from: 'Pharmacy desk', kind: 'medicine' },
  { at: '11:29', who: 'Dr Adaeze Okafor', role: 'Doctor', what: 'Changed RX-3390 to azithromycin', patient: 'Bola Adeyemi', from: 'Room 3B', kind: 'medicine' },
  { at: '11:24', who: 'System', role: 'System', what: 'Stopped RX-3390: penicillin allergy', patient: 'Bola Adeyemi', from: '—', kind: 'medicine' },
  { at: '11:12', who: 'Toyin Bello', role: 'Admin', what: 'Turned on “Add a walk-in” for nurses', patient: '—', from: 'Office laptop', kind: 'access' },
  { at: '10:52', who: 'Nurse Ifeanyi Obi', role: 'Nurse', what: 'Emergency access: opened record', patient: 'Halima Yusuf', from: 'Ward 3 tablet', kind: 'records', review: 'Reason: “covering Ward 2”' },
  { at: '10:47', who: 'Funke Ade', role: 'Nurse', what: 'Recorded vitals, allergy added', patient: 'Bola Adeyemi', from: 'Vitals bay 1', kind: 'records' },
  { at: '10:42', who: 'Dr Adaeze Okafor', role: 'Doctor', what: 'Completed a visit', patient: 'Chiamaka Eze', from: 'Room 3B', kind: 'records' },
  { at: '09:58', who: 'Patient', role: 'Patient', what: 'Signed up · phone stored encrypted', patient: 'Yemi Ogunleye', from: 'Phone app', kind: 'other' },
]
const HOURS = [38, 96, 160, 210, 184, 150, 120, 90, 70, 50, 26, 10]
const TABS: Array<[string, string]> = [['all', 'Everything'], ['records', 'Records opened'], ['medicine', 'Medicine'], ['access', 'Access changes'], ['review', 'To review · 1']]

// Who did what, and when. Read only.
const ActivityDemo = () => {
  const confirm = useConfirm()
  const [tab, setTab] = useState('all')
  const [ok, setOk] = useState(false)
  const [dl, setDl] = useState(false)
  const rows = ROWS.filter((r) => tab === 'all' || (tab === 'review' ? r.review && !ok : r.kind === tab))
  return (
    <>
      <PageHead kicker="Who did what, and when. Nothing here can be edited." title="Activity log" right={<button type="button" className={dl ? btn.done : btn.secondary} onClick={() => setDl(!dl)}>{dl ? '✓ Today’s log is ready to save (demo)' : 'Download for audit'}</button>} />
      <div role="tablist" aria-label="Filter" className="flex flex-wrap gap-1.5">{TABS.map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-10 rounded-full px-4 text-sm ${tab === k ? 'bg-accent font-semibold text-white' : 'bg-white shadow-sm'} ${k === 'review' && !ok && tab !== k ? 'text-[#8A3F0E]' : ''}`}>{k === 'review' && ok ? 'To review · 0' : l}</button>)}</div>
      <Panel label="Today, by hour">
        <Title right={<span className="sub font-mono text-sm">1,204 actions</span>}>Today, by hour</Title>
        <div className="flex h-16 items-end gap-1" role="img" aria-label="Actions by hour, busiest at 10:00">{HOURS.map((n, i) => <span key={i} className={`flex-1 rounded-t ${i === 4 ? 'bg-kola' : i > 4 ? 'bg-accent/25' : 'bg-accent'}`} style={{ height: `${(n / 210) * 100}%` }} />)}</div>
        <div className="sub flex justify-between font-mono text-[11px]"><span>07</span><span>11 now</span><span>18</span></div>
      </Panel>
      <Panel label="Log" className="overflow-hidden p-0!">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Who', 'What', 'Patient', 'From'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.at + r.what} className={`border-t border-rule align-top ${r.review && !ok ? 'bg-[#FCE9DC]/60' : ''}`}>
                  <td className="px-4 py-3 font-mono">{r.at}</td>
                  <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{r.who}</span><span className="sub text-xs font-normal">{r.role}</span></th>
                  <td className="px-4 py-3">{r.what}{r.review && (<span className="mt-1 flex flex-wrap items-center gap-2">{ok ? <Pill tone="safe">Reviewed by Toyin</Pill> : <Pill tone="kola">To review</Pill>}<span className="sub text-xs">{r.review}</span>{!ok && <button type="button" className="text-xs font-semibold text-accent" onClick={async () => { if (await confirm({ title: 'Mark as reviewed?', body: 'Your name goes on the log.', yes: 'Mark reviewed' })) { setOk(true) } }}>Mark reviewed</button>}</span>)}</td>
                  <td className="px-4 py-3">{r.patient}</td>
                  <td className="sub px-4 py-3">{r.from}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={5} className="sub px-4 py-6 text-center">Nothing left to review.</td></tr>}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}

const ActivityPage = () => (isLive ? <ActivityLive /> : <ActivityDemo />)

export default ActivityPage
