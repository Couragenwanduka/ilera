import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '../../components/styles'
import { Choice, PageHead, Panel, Pill, Title } from '../../components/ui'
import type { Tone } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import CheckinLive from './live/CheckinLive'

type Row = { at: string; name: string; doctor: string; status: string; tone: Tone; late?: boolean }
const BOOKED: Row[] = [
  { at: '10:30', name: 'Chiamaka Eze', doctor: 'Dr Okafor', status: 'With doctor', tone: 'indigo' },
  { at: '11:00', name: 'Bola Adeyemi', doctor: 'Dr Okafor', status: 'Arrived 10:41', tone: 'safe' },
  { at: '11:15', name: 'Femi Ojo', doctor: 'Dr Nwachukwu', status: 'Arrived 10:26', tone: 'safe' },
  { at: '11:30', name: 'Ibrahim Musa', doctor: 'Dr Okafor', status: 'Arrived 10:32', tone: 'safe' },
  { at: '11:45', name: 'Danjuma Audu', doctor: 'Dr Nwachukwu', status: 'Not here yet', tone: 'muted', late: true },
]
type Level = 'routine' | 'soon' | 'first'
const HINT: Record<Level, string> = { routine: 'Joins the end of the queue.', soon: 'Goes after the patient being seen now.', first: 'Goes to the top. Tell the doctor now.' }

const CheckinDemo = () => {
  const confirm = useConfirm()
  const [rows, setRows] = useState(BOOKED)
  const [texted, setTexted] = useState(false)
  const [scanned, setScanned] = useState(false)
  const [walk, setWalk] = useState({ name: '', phone: '', why: '' })
  const [level, setLevel] = useState<Level>('routine')
  const [added, setAdded] = useState<string | null>(null)
  const nowAt = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date())

  const scan = () => {
    setScanned(true)
    setRows(rows.map((r) => (r.name === 'Danjuma Audu' ? { ...r, status: `Arrived ${nowAt()}`, tone: 'safe', late: false } : r)))
  }
  const add = () => {
    if (!walk.name.trim()) return
    const row: Row = { at: 'Walk-in', name: walk.name.trim(), doctor: 'Next free', status: level === 'first' ? '! See first' : 'Waiting', tone: level === 'first' ? 'alarm' : 'muted' }
    setRows(level === 'first' ? [row, ...rows] : [...rows, row])
    setAdded(walk.name.trim())
    setWalk({ name: '', phone: '', why: '' })
    setLevel('routine')
  }

  return (
    <>
      <PageHead kicker="Front desk · Heart clinic" title="Check-in desk"
        right={<Link to="/nurse/on-the-way" className={btn.small + ' h-10'}>On the way: 2 sharing · Uche may be 20 min late</Link>} />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Scan">
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" onClick={scan} aria-label="Demo: scan Danjuma's code" className="flex h-24 w-24 flex-none items-center justify-center rounded-2xl border-2 border-dashed border-teal text-teal">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10" /></svg>
              </button>
              <div className="flex flex-1 flex-col gap-1">
                <p className="text-lg font-semibold">Scan the code on their phone</p>
                <p className="sub text-sm">No phone? Ask for their name and date of birth.</p>
                {scanned && <p role="status" className="text-sm font-semibold text-teal">✓ Danjuma Audu checked in. Dr Nwachukwu can see he is here.</p>}
              </div>
            </div>
          </Panel>
          <div className="panel overflow-x-auto">
            <p className="px-5 pt-4 text-[15px] font-semibold">Booked this morning</p>
            <table className="mt-2 w-full min-w-[560px] border-collapse text-sm">
              <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Patient', 'Doctor', 'Status'].map((h) => <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} className="border-t border-rule">
                    <td className="px-5 py-3 font-mono">{r.at}</td><td className="px-5 py-3 font-semibold">{r.name}</td><td className="sub px-5 py-3">{r.doctor}</td>
                    <td className="px-5 py-3">
                      <span className="flex flex-wrap items-center gap-2"><Pill tone={r.tone}>{r.status}</Pill>
                        {r.late && <button type="button" className="text-xs font-semibold text-teal" onClick={async () => { if (texted || await confirm({ title: 'Text him?', body: 'He gets an SMS that he is late for his visit.', yes: 'Send text' })) { setTexted(true) } }}>{texted ? '✓ Texted' : 'Text him'}</button>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <Panel label="Walk-in" className="self-start">
          <Title>Walk-in</Title>
          <p className="sub text-sm">No booking. Takes about a minute.</p>
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); add() }}>
            <label className="flex flex-col gap-1 text-sm font-semibold">Full name<input className={inputCls} value={walk.name} onChange={(e) => setWalk({ ...walk, name: e.target.value })} autoComplete="off" /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Phone<input className={`${inputCls} font-mono`} inputMode="tel" value={walk.phone} onChange={(e) => setWalk({ ...walk, phone: e.target.value })} placeholder="0803 000 0000" autoComplete="off" /></label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Why they came<input className={inputCls} value={walk.why} onChange={(e) => setWalk({ ...walk, why: e.target.value })} placeholder="e.g. chest tight since morning" /></label>
            <p className="text-sm font-semibold">How soon</p>
            <Choice label="How soon" value={level} onChange={setLevel} options={[{ value: 'routine', label: 'Routine' }, { value: 'soon', label: 'Soon' }, { value: 'first', label: 'See first' }]} />
            <p className={`text-[13px] ${level === 'first' ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{HINT[level]}</p>
            <button className={btn.primary} disabled={!walk.name.trim()}>Add to the queue</button>
            {added && <p role="status" className="text-sm font-semibold text-teal">✓ {added} is in the queue.</p>}
          </form>
        </Panel>
      </div>
    </>
  )
}

const CheckinPage = () => (isLive ? <CheckinLive /> : <CheckinDemo />)

export default CheckinPage
