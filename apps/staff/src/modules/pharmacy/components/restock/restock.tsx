import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import RestockLive from './restock-live'

const ITEMS = [
  { id: 'a', name: 'Amlodipine 10 mg', why: '140 left · about 4 days', step: 100, unit: 50, start: 600 },
  { id: 'b', name: 'Azithromycin 500 mg', why: '45 left · about 5 days', step: 50, unit: 400, start: 300 },
  { id: 'c', name: 'Furosemide 40 mg injection', why: '18 left · about 6 days · fridge', step: 20, unit: 350, start: 100 },
]
const STAGES = ['Asked', 'Approved', 'On the way', 'Received']
const PAST = [
  { kind: 'Request', id: 'RQ-1188', when: 'asked 13 Dec', at: 1, note: 'Toyin changed ceftriaxone from 200 to 120. "Most of the old batch is still good."' },
  { kind: 'Order', id: 'PO-1182', when: 'approved 12 Dec', at: 2, note: 'Metformin, paracetamol, gloves · arrives tomorrow' },
  { kind: 'Order', id: 'PO-1175', when: 'approved 6 Dec', at: 3, note: '2 boxes short: atorvastatin. Asked the store.', last: 'Received 8 Dec' },
]

const RestockDemo = () => {
  const confirm = useConfirm()
  const [q, setQ] = useState<Record<string, number>>(Object.fromEntries(ITEMS.map((i) => [i.id, i.start])))
  const [sent, setSent] = useState(false)
  const set = (id: string, v: number) => { if (!sent) setQ({ ...q, [id]: Math.max(0, v) }) }
  const total = ITEMS.reduce((t, i) => t + q[i.id] * i.unit, 0)
  const n = ITEMS.filter((i) => q[i.id] > 0).length

  return (
    <>
      <PageHead kicker="From the central store and suppliers" title="Restock requests" />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel label="New request" className="self-start">
          <Title right={<span className="sub text-sm" role="status">{n} {n === 1 ? 'medicine' : 'medicines'} to order</span>}>New request · admin approves</Title>
          <ul className="flex flex-col gap-2">
            {ITEMS.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3.5">
                <span className="flex min-w-40 flex-1 flex-col"><span className="font-semibold">{i.name}</span><span className="sub text-[13px]">{i.why}</span></span>
                <span className="flex items-center gap-1">
                  <button type="button" disabled={sent} aria-label={`Less ${i.name}`} className="h-9 w-9 rounded-lg border border-line bg-white text-lg disabled:opacity-50" onClick={() => set(i.id, q[i.id] - i.step)}>−</button>
                  <span className="w-14 text-center font-mono" aria-live="polite">{q[i.id]}</span>
                  <button type="button" disabled={sent} aria-label={`More ${i.name}`} className="h-9 w-9 rounded-lg border border-line bg-white text-lg disabled:opacity-50" onClick={() => set(i.id, q[i.id] + i.step)}>+</button>
                </span>
                <span className="flex w-24 flex-col text-right"><span className="font-mono font-semibold">{naira(q[i.id] * i.unit)}</span><span className="sub text-xs">{naira(i.unit)} each</span></span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-rule pt-3 text-lg font-semibold"><span>Total</span><span className="font-mono">{naira(total)}</span></p>
          <p className="sub text-[13px]">About 6 weeks of use. Toyin (admin) approves it, then the store delivers in about 2 days.</p>
          <button type="button" disabled={!n && !sent} className={sent ? btn.done : btn.primary} onClick={async () => { if (sent || await confirm({ title: 'Send this order to admin?', body: 'Toyin approves it before anything is bought.', yes: 'Send it' })) { setSent(!sent) } }}>{sent ? '✓ Sent to Toyin · waiting' : 'Ask admin to approve'}</button>
          {sent && <Note>You can still change it until Toyin opens it. You get a message when it is approved.</Note>}
        </Panel>
        <div className="flex flex-col gap-3">
          {PAST.map((p) => (
            <Panel key={p.id} label={`${p.kind} ${p.id}`}>
              <p className="flex flex-wrap items-baseline gap-2"><span className="sub text-sm">{p.kind}</span><span className="font-mono font-semibold">{p.id}</span><span className="sub text-sm">· {p.when}</span></p>
              <ol className="grid grid-cols-4 gap-1.5" aria-label="Progress">
                {STAGES.map((s, i) => (
                  <li key={s} aria-current={i === p.at ? 'step' : undefined} className="flex flex-col gap-1">
                    <span className={`h-1.5 rounded-full ${i <= p.at ? 'bg-accent' : 'bg-mist'}`} />
                    <span className={`text-xs ${i === p.at ? 'font-semibold' : 'sub'}`}>{i === 3 && p.last ? p.last : s}</span>
                  </li>
                ))}
              </ol>
              <p className={`text-sm ${p.id === 'PO-1175' ? 'font-semibold text-[#8A3F0E]' : ''}`}>{p.note}</p>
            </Panel>
          ))}
        </div>
      </div>
    </>
  )
}

const RestockPage = () => (isLive ? <RestockLive /> : <RestockDemo />)

export default RestockPage
