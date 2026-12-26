import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { PageHead, Panel, Pill } from '@/components/ui'
import { useCountMedicine, useMedicines, useStockForecast } from '../../hooks/use-pharmacy'
import type { Medicine, StockLine, StockStatus } from '../../types'
import { shortDate } from '@/lib/format'

const STATUS: Record<StockStatus, { text: string; tone: 'alarm' | 'kola' | 'safe' | 'muted' }> = {
  ORDER_NOW: { text: '! Order now', tone: 'alarm' },
  ORDER_SOON: { text: 'Order soon', tone: 'kola' },
  OK: { text: 'OK', tone: 'safe' },
  NO_RECENT_USE: { text: 'No use in 4 weeks', tone: 'muted' },
  NOT_ENOUGH_HISTORY: { text: 'Too new to guess', tone: 'muted' },
}

/** "About 12 days · to Thu 7 Jan", from the last four weeks of use. */
const lasts = (f: StockLine | undefined) =>
  !f || f.daysLeft == null ? <span className="sub">–</span>
    : <span className="flex flex-col"><span className="font-semibold">About {f.daysLeft} {f.daysLeft === 1 ? 'day' : 'days'}</span><span className="sub text-xs">to {shortDate(f.runsOutOn!)} · {f.perDay} a day</span></span>

const CountCell = ({ m }: { m: Medicine }) => {
  const confirm = useConfirm()
  const count = useCountMedicine()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  if (!open) return <button type="button" className="text-sm font-semibold text-accent" onClick={() => { setValue(String(m.inStock)); setOpen(true) }}>Count</button>
  const n = Number(value)
  return (
    <form className="flex items-center gap-1.5" onSubmit={async (e) => {
      e.preventDefault()
      if (await confirm({ title: `Set ${m.name} ${m.strength} to ${n.toLocaleString('en-NG')}?`, body: `The count says ${m.inStock.toLocaleString('en-NG')}. The difference is recorded with your name.`, yes: 'Save count' })) {
        count.mutate({ id: m.id, inStock: n }, { onSuccess: () => setOpen(false) })
      }
    }}>
      <input aria-label={`Counted ${m.name} ${m.strength}`} className={`${inputCls} w-24 py-1.5 font-mono`} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} autoFocus />
      <button className={btn.small} disabled={value === '' || count.isPending}>Save</button>
      <button type="button" className="sub text-xs font-semibold" onClick={() => setOpen(false)}>Cancel</button>
      {count.isError && <span role="alert" className="text-xs font-semibold text-[#8A3F0E]">! {count.error.message}</span>}
    </form>
  )
}

// What is on the shelves, drawn against the reorder line. Real data.
const StockLive = () => {
  const medicines = useMedicines()
  const forecast = useStockForecast()
  const byId = new Map((forecast.data?.medicines ?? []).map((f) => [f.medicineId, f]))
  if (medicines.isPending) return <Loading label="Loading stock" />
  if (medicines.isError) return <ErrorCard title="We could not load the stock." body={medicines.error.message} />
  const low = medicines.data.filter((m) => m.low).length
  const orderNow = forecast.data?.medicines.filter((f) => f.status === 'ORDER_NOW').length
  return (
    <>
      <PageHead kicker="Counts change as medicines are marked ready" title="Stock" />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="panel p-4"><dd className="font-display text-[28px] font-bold">{medicines.data.length}</dd><dt className="sub text-sm">medicines on the list</dt></div>
        <div className="panel p-4"><dd className={`font-display text-[28px] font-bold ${low ? 'text-[#8A3F0E]' : ''}`}>{low}</dd><dt className="sub text-sm">below reorder line</dt></div>
        {orderNow != null && <div className="panel p-4"><dd className={`font-display text-[28px] font-bold ${orderNow ? 'text-alarm' : ''}`}>{orderNow}</dd><dt className="sub text-sm">to order now, by the forecast</dt></div>}
      </dl>
      <Panel label="Medicines" className="p-0! overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-sm">
            <thead><tr className="sub bg-desk/70 text-left text-xs">{['Medicine', 'Shelf', 'In stock', 'Level · line is reorder point', 'Lasts', 'Status', ''].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {medicines.data.map((m) => {
                const max = Math.max(m.reorderLevel * 3, m.inStock, 1)
                return (
                  <tr key={m.id} className="border-t border-rule">
                    <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{m.name} {m.strength}</span><span className="sub text-xs font-normal">{m.form}</span></th>
                    <td className="px-4 py-3 font-mono">{m.shelf}</td>
                    <td className="px-4 py-3 font-mono">{m.inStock.toLocaleString('en-NG')}</td>
                    <td className="px-4 py-3">
                      <div className="relative h-2.5 w-48 rounded-full bg-mist" role="img" aria-label={`${m.inStock} in stock, reorder at ${m.reorderLevel}`}>
                        <div className={`h-full rounded-full ${m.low ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(m.inStock / max) * 100}%` }} />
                        <span aria-hidden="true" className="absolute -top-1 -bottom-1 w-0.5 bg-ink" style={{ left: `${(m.reorderLevel / max) * 100}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3">{lasts(byId.get(m.id))}</td>
                    <td className="px-4 py-3">{byId.get(m.id) ? <Pill tone={STATUS[byId.get(m.id)!.status].tone}>{STATUS[byId.get(m.id)!.status].text}</Pill>
                      : m.low ? <Pill tone="kola">Low · reorder</Pill> : <Pill tone="safe">OK</Pill>}</td>
                    <td className="px-4 py-3"><CountCell m={m} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Panel>
      {forecast.data && <p className="sub text-xs">{forecast.data.basis}</p>}
      {forecast.isError && <p className="sub text-xs">The forecast could not load: {forecast.error.message} The counts above are still right.</p>}
    </>
  )
}

export default StockLive
