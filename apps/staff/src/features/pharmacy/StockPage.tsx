import { Link } from 'react-router'
import { btn } from '../../components/styles'
import { PageHead, Panel, Pill } from '../../components/ui'
import { isLive } from '../../lib/config'
import StockLive from './live/StockLive'

// Level bars are drawn against the reorder line, so "low" reads at a glance.
const ROWS: Array<{ name: string; form: string; shelf: string; n: number; line: number }> = [
  { name: 'Amlodipine 10 mg', form: 'tablets', shelf: 'B4', n: 140, line: 300 },
  { name: 'Azithromycin 500 mg', form: 'tablets', shelf: 'A2', n: 45, line: 100 },
  { name: 'Atorvastatin 20 mg', form: 'tablets', shelf: 'B5', n: 820, line: 300 },
  { name: 'Metformin 500 mg', form: 'tablets', shelf: 'C1', n: 1200, line: 400 },
  { name: 'Furosemide 40 mg', form: 'injection', shelf: 'Fridge', n: 18, line: 30 },
  { name: 'Amoxicillin 500 mg', form: 'capsules', shelf: 'A1', n: 180, line: 120 },
  { name: 'Paracetamol 1 g', form: 'tablets', shelf: 'D2', n: 2400, line: 800 },
  { name: 'Insulin, short acting', form: 'pens', shelf: 'Fridge', n: 24, line: 12 },
]
const STATS: Array<[string, string]> = [['214', 'medicines on the shelves'], ['3', 'below reorder line'], ['0', 'run out this month'], ['4 °C', 'fridge, checked 10:00']]

const StockDemo = () => (
  <>
    <PageHead kicker={<>Counted this morning at <span className="font-mono">08:10</span></>} title="Stock" right={<Link to="/pharmacy/restock" className={btn.primary}>Reorder the low ones</Link>} />
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {STATS.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i === 1 ? 'text-[#8A3F0E]' : ''}`}>{n}</dd><dt className="sub text-sm">{l}</dt></div>)}
    </dl>
    <Panel label="Medicines" className="p-0! overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead><tr className="sub bg-desk/70 text-left text-xs">{['Medicine', 'Shelf', 'In stock', 'Level · line is reorder point', 'Status'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {ROWS.map((r) => {
              const low = r.n < r.line
              const max = Math.max(r.line * 3, r.n)
              return (
                <tr key={r.name} className="border-t border-rule">
                  <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{r.name}</span><span className="sub text-xs font-normal">{r.form}</span></th>
                  <td className="px-4 py-3 font-mono">{r.shelf}</td>
                  <td className="px-4 py-3 font-mono">{r.n.toLocaleString('en-NG')}</td>
                  <td className="px-4 py-3">
                    <div className="relative h-2.5 w-48 rounded-full bg-mist" role="img" aria-label={`${r.n} in stock, reorder at ${r.line}`}>
                      <div className={`h-full rounded-full ${low ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(r.n / max) * 100}%` }} />
                      <span aria-hidden="true" className="absolute -top-1 -bottom-1 w-0.5 bg-ink" style={{ left: `${(r.line / max) * 100}%` }} />
                    </div>
                  </td>
                  <td className="px-4 py-3">{low ? <Pill tone="kola">Low · reorder</Pill> : <Pill tone="safe">OK</Pill>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  </>
)

const StockPage = () => (isLive ? <StockLive /> : <StockDemo />)

export default StockPage
