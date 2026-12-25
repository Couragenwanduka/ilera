import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Avatar, PageHead, Panel, Pill, Title } from '../../components/ui'
import { btn } from '../../components/styles'
import { ORDERS, PATIENTS, TESTS, type Order } from '../../lib/demo/data'
import { isLive } from '../../lib/config'
import OrdersLive from './live/OrdersLive'

const OrdersDemo = () => {
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const [who, setWho] = useState(params.get('for') ?? 'chiamaka')
  const [picked, setPicked] = useState<string[]>([])
  const [orders, setOrders] = useState<Order[]>(ORDERS)
  const p = PATIENTS.find((x) => x.id === who) ?? PATIENTS[0]
  const toggle = (t: string) => setPicked((ps) => (ps.includes(t) ? ps.filter((x) => x !== t) : [...ps, t]))
  const send = () => {
    setOrders([...picked.map((t, i) => ({ id: `new-${Date.now()}-${i}`, patient: p.name, what: t, type: 'Test' as const, progress: 'Sent to the lab', tone: 'indigo' as const })), ...orders])
    setPicked([])
  }

  return (
    <>
      <PageHead kicker="Tests and medicines you asked for" title="Orders" />
      <Panel label="New order">
        <div className="flex flex-wrap items-center gap-3">
          <Title>New order for</Title>
          <span className="flex items-center gap-2"><Avatar ini={p.ini} size={30} />
            <select aria-label="Patient" className="rounded-xl border-[1.5px] border-line bg-white px-3 py-1.5 font-semibold text-ink" value={who} onChange={(e) => { setWho(e.target.value); setPicked([]) }}>
              {PATIENTS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </span>
        </div>
        <p className="sub text-sm">Tap the tests to add them</p>
        <div className="flex flex-wrap gap-2">
          {TESTS.map((t) => {
            const on = picked.includes(t)
            return <button key={t} type="button" aria-pressed={on} onClick={() => toggle(t)} className={`h-10 rounded-xl px-3.5 text-sm font-semibold ${on ? 'bg-indigo text-white' : 'border border-line bg-white text-ink'}`}>{on ? '✓' : '+'} {t}</button>
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="sub flex-1 text-sm" role="status">{picked.length ? `${picked.length} chosen: ${picked.join(', ')}` : 'Nothing chosen yet'}</p>
          <button type="button" className={btn.primary} disabled={!picked.length} onClick={async () => { if (await confirm({ title: 'Send these tests to the lab?', body: 'The lab sees them now.', yes: 'Send' })) { send() } }}>Send to the lab</button>
        </div>
      </Panel>
      <div className="panel overflow-x-auto">
        <p className="px-5 pt-4 text-[15px] font-semibold">Today and yesterday</p>
        <table className="mt-2 w-full min-w-[640px] border-collapse text-sm">
          <thead><tr className="sub bg-desk/70 text-left text-xs">{['Patient', 'Order', 'Type', 'Progress'].map((h) => <th key={h} scope="col" className="px-5 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-t border-rule">
                <td className="px-5 py-3 font-semibold">{o.patient}</td><td className="px-5 py-3">{o.what}</td><td className="sub px-5 py-3">{o.type}</td>
                <td className="px-5 py-3"><Pill tone={o.tone}>{o.progress}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

const OrdersPage = () => (isLive ? <OrdersLive /> : <OrdersDemo />)

export default OrdersPage
