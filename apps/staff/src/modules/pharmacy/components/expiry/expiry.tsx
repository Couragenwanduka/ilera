import { useState } from 'react'
import { PageHead, Panel, Pill } from '@/components/ui'
import { isLive } from '@/lib/config'
import ExpiryLive from './expiry-live'

type Row = { name: string; batch: string; shelf: string; left: number; days: number; act: string }
const ROWS: Row[] = [
  { name: 'Insulin, short acting', batch: 'BT-7741', shelf: 'Fridge', left: 8, days: 6, act: 'Use first, then send back the rest' },
  { name: 'Amoxicillin 500 mg', batch: 'BT-6620', shelf: 'A1', left: 60, days: 12, act: 'Use first' },
  { name: 'Furosemide 40 mg', batch: 'BT-7103', shelf: 'Fridge', left: 10, days: 21, act: 'Use first' },
  { name: 'Ceftriaxone 1 g', batch: 'BT-5518', shelf: 'A3', left: 40, days: 34, act: 'Ask the store to swap' },
  { name: 'Salbutamol inhaler', batch: 'BT-6902', shelf: 'D1', left: 15, days: 58, act: 'Watch' },
  { name: 'Oral rehydration salts', batch: 'BT-4471', shelf: 'D4', left: 120, days: 83, act: 'Watch' },
]
const RANGES: Array<[string, number]> = [['Next 90 days', 90], ['2 weeks', 14], ['1 month', 30]]
const tone = (d: number) => (d <= 14 ? 'bg-alarm' : d <= 30 ? 'bg-kola' : 'bg-accent')

// Batches that run out of date soon, drawn on a 90-day line.
const ExpiryDemo = () => {
  const [range, setRange] = useState(90)
  const [first, setFirst] = useState<Record<string, boolean>>({ 'BT-7741': true, 'BT-6620': true, 'BT-7103': true })
  const rows = ROWS.filter((r) => r.days <= range)

  return (
    <>
      <PageHead kicker="Batches that run out of date in the next 90 days" title="Expiring soon"
        right={<div role="radiogroup" aria-label="Show" className="flex gap-1 rounded-xl bg-white p-1 shadow-sm">{RANGES.map(([l, d]) => <button key={d} type="button" role="radio" aria-checked={range === d} onClick={() => setRange(d)} className={`h-9 rounded-lg px-3 text-sm ${range === d ? 'bg-accent font-semibold text-white' : ''}`}>{l}</button>)}</div>} />
      <div className="grid gap-5 xl:grid-cols-[1fr_260px]">
        <Panel label="Timeline">
          <div className="relative h-28" role="img" aria-label={ROWS.map((r) => `${r.name} in ${r.days} days`).join(', ')}>
            <div className="absolute inset-x-0 top-14 h-0.5 bg-mist" />
            {[0, 30, 60, 90].map((d) => <span key={d} className="sub absolute top-[66px] -translate-x-1/2 text-xs" style={{ left: `${(d / 90) * 100}%` }}>{d === 0 ? 'today' : `${d} d`}</span>)}
            {ROWS.map((r, i) => (
              <span key={r.batch} className={`absolute flex -translate-x-1/2 flex-col items-center ${r.days > range ? 'opacity-25' : ''}`} style={{ left: `${(r.days / 90) * 100}%`, top: i % 2 ? 0 : 20 }}>
                <span className="text-[11px] font-semibold whitespace-nowrap">{r.name.split(/[ ,]/)[0]}</span>
                <span className={`mt-1 h-3 w-3 rounded-full ${tone(r.days)}`} />
              </span>
            ))}
          </div>
        </Panel>
        <dl className="grid grid-cols-3 gap-2.5 xl:grid-cols-1">
          <div className="panel p-4"><dd className="font-display text-[28px] font-bold">6</dd><dt className="sub text-sm">batches to watch</dt></div>
          <div className="panel p-4"><dd className="font-display text-[28px] font-bold">0</dd><dt className="sub text-sm">already out of date</dt></div>
          <div className="panel p-4"><dd className="font-display text-lg font-bold">Use first</dd><dt className="sub text-sm">shows when you pick these</dt></div>
        </dl>
      </div>
      <Panel label="Batches" className="p-0! overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Medicine', 'Batch', 'Shelf', 'Left', 'Out of date in', 'What to do', 'Use first'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.batch} className="border-t border-rule">
                  <th scope="row" className="px-4 py-3 text-left font-semibold">{r.name}</th>
                  <td className="px-4 py-3 font-mono">{r.batch}</td>
                  <td className="px-4 py-3 font-mono">{r.shelf}</td>
                  <td className="px-4 py-3 font-mono">{r.left}</td>
                  <td className="px-4 py-3"><Pill tone={r.days <= 14 ? 'alarm' : r.days <= 30 ? 'kola' : 'muted'}>{r.days} days</Pill></td>
                  <td className="px-4 py-3">{r.act}</td>
                  <td className="px-4 py-3">
                    <button type="button" role="switch" aria-checked={!!first[r.batch]} aria-label={`Use ${r.batch} first`} onClick={() => setFirst({ ...first, [r.batch]: !first[r.batch] })} className={`relative h-6 w-10 rounded-full ${first[r.batch] ? 'bg-accent' : 'bg-line'}`}>
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${first[r.batch] ? 'left-[18px]' : 'left-0.5'}`} />
                    </button>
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

const ExpiryPage = () => (isLive ? <ExpiryLive /> : <ExpiryDemo />)

export default ExpiryPage
