import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { PageHead, Panel, Title } from '../../components/ui'
import { HMO } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import MoneyLive from './live/MoneyLive'

const SOURCES: Array<[string, string, number, number]> = [['Clinic visits', 'Visit fees', 6.8, 0.42], ['Pharmacy', 'Medicines sold', 5.9, 0.31], ['Lab tests', 'Blood, ECG, scans', 3.1, 0.18], ['Ward beds', 'Nights on the ward', 1.9, 0.09], ['Online visits', 'Video and voice', 0.7, 0.04]]
const OWED: Array<[string, string, string, string, string]> = [
  ['hmo', `${HMO} claims`, '46 claims · oldest 38 days', '₦1.20m', 'Chase'], ['nhia', 'NHIA claims', '31 claims · oldest 52 days', '₦0.60m', 'Chase'],
  ['ward', 'Ward 2 bills', '3 patients · paid when they go home', '₦0.54m', 'View'], ['left', 'Left without paying', '12 patients · this month', '₦0.31m', 'Remind'],
]
const PAY: Array<[string, number, string]> = [['When booking, card or transfer', 41, 'bg-accent'], ['At the desk, cash or card', 34, 'bg-accent/55'], ['HMO or NHIA', 25, 'bg-kola']]
const m = (v: number) => (v >= 1 ? `₦${v.toFixed(1)}m` : `₦${Math.round(v * 1000)}k`)

const MoneyDemo = () => {
  const confirm = useConfirm()
  const [month, setMonth] = useState(true)
  const [chased, setChased] = useState<Record<string, boolean>>({})
  const max = Math.max(...SOURCES.map((s) => (month ? s[2] : s[3])))
  const stats: Array<[string, string]> = [[month ? '₦18.4m' : '₦1.04m', 'taken in'], ['₦2.65m', 'still owed to us'], [month ? '₦1.24m' : '₦0.09m', 'spent on stock and supplies'], ['41%', 'paid before the visit']]

  return (
    <>
      <PageHead kicker="Where money comes from, and what is still owed" title="Money"
        right={<div role="tablist" aria-label="Period" className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">{([[false, 'Today'], [true, 'December']] as const).map(([k, l]) => <button key={l} role="tab" type="button" aria-selected={month === k} onClick={() => setMonth(k)} className={`h-9 rounded-lg px-3.5 text-sm ${month === k ? 'bg-accent font-semibold text-white' : ''}`}>{l}</button>)}</div>} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([n, l]) => <div key={l} className="panel p-4"><dd className="font-display text-[28px] font-bold">{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Where it comes from">
            <Title>Where it comes from</Title>
            <ul className="flex flex-col gap-3">
              {SOURCES.map(([n, s, mo, td]) => { const v = month ? mo : td; return (
                <li key={n} className="grid grid-cols-[150px_1fr_70px] items-center gap-3">
                  <span className="flex flex-col"><span className="font-semibold">{n}</span><span className="sub text-xs">{s}</span></span>
                  <span className="h-3 rounded-full bg-mist"><span className={`block h-full rounded-full ${n === 'Online visits' ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(v / max) * 100}%` }} /></span>
                  <span className="text-right font-mono">{m(v)}</span>
                </li>
              ) })}
            </ul>
          </Panel>
          <Panel label="How people pay">
            <Title>How people pay</Title>
            <div className="flex h-4 overflow-hidden rounded-full" role="img" aria-label={PAY.map(([l, p]) => `${l} ${p}%`).join(', ')}>{PAY.map(([l, p, c]) => <span key={l} className={c} style={{ width: `${p}%` }} />)}</div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">{PAY.map(([l, p, c]) => <li key={l} className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded ${c}`} />{l} · {p}%</li>)}</ul>
          </Panel>
        </div>
        <div className="flex flex-col gap-5">
          <Panel label="Still owed">
            <Title>Still owed</Title>
            <ul className="flex flex-col divide-y divide-rule">
              {OWED.map(([id, n, s, amt, b]) => { const done = chased[id]; return (
                <li key={id} className="flex items-center gap-3 py-3">
                  <span className="flex flex-1 flex-col"><span className="font-semibold">{n}</span><span className={`text-[13px] ${done ? 'text-accent' : id === 'nhia' ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{done ? (b === 'Remind' ? 'Reminder sent by SMS just now' : 'Asked again just now') : s}</span></span>
                  <span className="font-mono font-semibold">{amt}</span>
                  <button type="button" disabled={b === 'View'} title={b === 'View' ? 'Opens the ward bills (not in this demo)' : undefined} className={`h-9 rounded-xl px-3 text-sm font-semibold ${done ? 'bg-accent-soft text-accent' : 'border border-line bg-white'}`} onClick={async () => { if (done || await confirm({ title: `${b}?`, body: `For ${n}, ${amt}.`, yes: b })) { setChased({ ...chased, [id]: !done }) } }}>{done ? '✓ Sent' : b}</button>
                </li>
              ) })}
            </ul>
          </Panel>
          <Panel label="Visit fees">
            <Title right={<span className="sub text-xs">Change per department</span>}>Visit fees</Title>
            <dl className="flex flex-col divide-y divide-rule text-sm">
              <div className="flex justify-between py-2"><dt>Clinic visit</dt><dd className="font-mono">{naira(15000)}</dd></div>
              <div className="flex justify-between py-2"><dt>Online visit</dt><dd className="font-mono">{naira(10000)}</dd></div>
            </dl>
            <p className="sub text-[13px]">Lab tests and medicines are billed when ordered.</p>
          </Panel>
        </div>
      </div>
    </>
  )
}

const MoneyPage = () => (isLive ? <MoneyLive /> : <MoneyDemo />)

export default MoneyPage
