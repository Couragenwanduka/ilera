import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Option, PageHead, Panel, Pill, Title } from '@/components/ui'
import type { Tone } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import VisitsLive from './day-visits-live'

type Row = [string, string, string, string, 'Clinic' | 'Online', string]
const ROWS: Row[] = [
  ['10:30', 'Chiamaka Eze', 'Dr Okafor', 'Heart', 'Clinic', 'With doctor'], ['11:00', 'Bola Adeyemi', 'Dr Okafor', 'Heart', 'Clinic', 'Vitals done'],
  ['11:00', 'Grace Eze', 'Dr Eze', "Women's health", 'Clinic', 'Clash'], ['11:00', 'Amaka Obi', 'Dr Eze', "Women's health", 'Clinic', 'Clash'],
  ['11:30', 'Ibrahim Musa', 'Dr Okafor', 'Heart', 'Clinic', 'May not come'], ['12:00', 'Aisha Bello', 'Dr Okafor', 'Heart', 'Online', 'Booked'],
  ['13:00', '3 patients', 'Dr Bello', 'Heart rehab', 'Clinic', 'Doctor off'],
]
const TONE: Record<string, Tone> = { 'With doctor': 'indigo', 'Vitals done': 'safe', Clash: 'alarm', 'May not come': 'kola', Booked: 'muted', 'Doctor off': 'kola' }
const FILTERS: Array<[string, string, (r: Row) => boolean]> = [['today', 'Today · 214', () => true], ['clash', 'Clashes · 2', (r) => r[5] === 'Clash'], ['online', 'Online · 38', (r) => r[4] === 'Online'], ['maybe', 'May not come · 12', (r) => r[5] === 'May not come'], ['cancel', 'Cancelled · 5', () => false]]
const FIXES: Array<[string, string, string, string]> = [['later', 'Move Amaka to 11:15', 'Dr Eze is free then', '11:15'], ['other', 'Move Amaka to Dr Adamu, 11:00', 'Same department, free now', '11:00'], ['online', 'Offer Amaka an online visit at 14:00', 'She said she can do online', '14:00']]

const VisitsDemo = () => {
  const confirm = useConfirm()
  const [f, setF] = useState('today')
  const [pick, setPick] = useState('later')
  const [done, setDone] = useState(false)
  const filt = FILTERS.find((x) => x[0] === f)!
  const rows = ROWS.filter(filt[2]).map((r): Row => (done && r[1] === 'Amaka Obi' ? [FIXES.find((x) => x[0] === pick)![3], r[1], pick === 'other' ? 'Dr Adamu' : r[2], r[3], pick === 'online' ? 'Online' : r[4], 'Moved'] : done && r[1] === 'Grace Eze' ? [...r.slice(0, 5), 'Booked'] as Row : r))
  const cur = FIXES.find((x) => x[0] === pick)!

  return (
    <>
      <PageHead kicker="Every booking across the hospital" title="All visits" />
      <div role="tablist" aria-label="Filter" className="flex flex-wrap gap-1.5">{FILTERS.map(([k, l]) => <button key={k} role="tab" type="button" aria-selected={f === k} onClick={() => setF(k)} className={`h-10 rounded-full px-4 text-sm ${f === k ? 'bg-accent font-semibold text-white' : 'bg-white shadow-sm'}`}>{l}</button>)}</div>
      <div className="grid gap-5 xl:grid-cols-[1fr_330px]">
        <Panel label="Visits" className="overflow-hidden p-0!">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Patient', 'Doctor', 'Department', 'Type', 'Now'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r[1]} className={`border-t border-rule ${r[5] === 'Clash' ? 'bg-[#FBE4E2]/50' : ''}`}>
                    <td className="px-4 py-3 font-mono">{r[0]}</td><th scope="row" className="px-4 py-3 text-left font-semibold">{r[1]}</th><td className="px-3 py-3 whitespace-nowrap">{r[2]}</td><td className="px-3 py-3">{r[3]}</td><td className="px-4 py-3">{r[4]}</td>
                    <td className="px-4 py-3"><Pill tone={TONE[r[5]] ?? 'safe'}>{r[5]}</Pill></td>
                  </tr>
                ))}
                {!rows.length && <tr><td colSpan={6} className="sub px-4 py-6 text-center">{f === 'clash' ? 'No clashes left.' : 'None shown in the demo.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel label="Booking clash" className="self-start">
          <Title right={<span className="sub font-mono text-sm">Dr Eze · 11:00</span>}>Booking clash</Title>
          <p className="text-[15px]">Grace Eze and Amaka Obi were both booked at 11:00. The second booking came from the front desk while the app was offline.</p>
          <p className="text-sm font-semibold">Pick a fix</p>
          <div role="radiogroup" aria-label="Pick a fix" className="flex flex-col gap-2">{FIXES.map(([k, t, s]) => <Option key={k} on={pick === k} onClick={() => { setPick(k); setDone(false) }} title={t} sub={s} />)}</div>
          <button type="button" className={done ? btn.done : btn.primary} onClick={async () => { if (done || await confirm({ title: 'Apply this fix?', body: 'Amaka gets a message about the change.', yes: 'Apply' })) { setDone(!done) } }}>{done ? `✓ Fixed · ${cur[1]}` : 'Apply and tell Amaka'}</button>
          <p className="sub text-[13px]">Amaka gets a text with the new time. She can reply to change it.</p>
        </Panel>
      </div>
    </>
  )
}

const VisitsPage = () => (isLive ? <VisitsLive /> : <VisitsDemo />)

export default VisitsPage
