import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import StockLive from './admin-stock-live'

type Line = [string, string, string, number, number, number]
const REQS: Array<{ id: string; who: string; role: string; why: string; lines: Line[] }> = [
  { id: 'RQ-1191', who: 'Sani Garba', role: 'Pharmacy', why: 'Sani Garba, pharmacist · asked 11:40 today · store delivers in about 2 days', lines: [['a', 'Amlodipine 10 mg', '140 left · about 4 days', 600, 100, 50], ['b', 'Azithromycin 500 mg', '45 left · about 5 days', 300, 50, 400], ['c', 'Furosemide 40 mg injection', '18 left · about 6 days', 100, 20, 350]] },
  { id: 'RQ-1192', who: 'Funke Ade', role: 'Ward 2', why: 'Nurse Funke Ade, Ward 2 · asked 09:15 today', lines: [['d', 'Gloves, medium', '2 boxes left · about 3 days', 20, 5, 4500], ['e', 'Saline drip, 500 ml', '30 left · about 9 days', 60, 20, 900]] },
]
const LOW: Array<[string, string, number, string]> = [['d', 'Gloves, medium', 3, 'Ward 2'], ['a', 'Amlodipine 10 mg', 4, 'Pharmacy'], ['b', 'Azithromycin 500 mg', 5, 'Pharmacy'], ['c', 'Furosemide injection', 6, 'Pharmacy'], ['f', 'Test strips, sugar', 9, 'Ward 2']]
const IN_REQ: Record<string, string> = { a: 'RQ-1191', b: 'RQ-1191', c: 'RQ-1191', d: 'RQ-1192' }
const BUDGET = 2_000_000

// The admin's side of a restock request: change, approve or send back.
const StockDemo = () => {
  const confirm = useConfirm()
  const [tab, setTab] = useState(0)
  const [q, setQ] = useState<Record<string, number>>({})
  const [done, setDone] = useState<Record<string, 'ok' | 'back'>>({})
  const r = REQS[tab]
  const qty = (l: Line) => q[l[0]] ?? l[3]
  const tot = (x: (typeof REQS)[number]) => x.lines.reduce((t, l) => t + qty(l) * l[5], 0)
  const state = done[r.id]
  const spent = 1_240_000 + REQS.filter((x) => done[x.id] === 'ok').reduce((t, x) => t + tot(x), 0)
  const changed = r.lines.some((l) => qty(l) !== l[3])
  const setLine = (l: Line, v: number) => { if (!state) setQ({ ...q, [l[0]]: Math.max(0, v) }) }

  return (
    <>
      <PageHead kicker="Pharmacy and ward supplies" title="Stock and orders" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="panel p-4"><p className="font-display text-[28px] font-bold">{REQS.filter((x) => !done[x.id]).length}</p><p className="sub text-sm">requests to approve</p></div>
        <div className="panel p-4"><p className="font-display text-[28px] font-bold text-[#8A3F0E]">4</p><p className="sub text-sm">run out within a week</p></div>
        <div className="panel col-span-2 flex flex-col gap-1.5 p-4">
          <p className="flex items-baseline justify-between"><span className="font-display text-[28px] font-bold">₦{(spent / 1e6).toFixed(2)}m</span><span className="sub text-sm">Budget {naira(BUDGET)}</span></p>
          <span className="h-2 rounded-full bg-mist"><span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (spent / BUDGET) * 100)}%` }} /></span>
          <p className="sub text-sm">spent on stock in December · {naira(BUDGET - spent)} left</p>
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="Requests">
          <div role="tablist" aria-label="Requests" className="flex flex-wrap gap-2">
            {REQS.map((x, i) => <button key={x.id} role="tab" type="button" aria-selected={tab === i} onClick={() => setTab(i)} className={`flex flex-col rounded-xl px-3.5 py-2 text-left ${tab === i ? 'bg-accent text-white' : 'border border-line bg-white'}`}><span className="font-mono text-sm font-semibold">{x.id} · {x.role}</span><span className="text-xs opacity-80">{done[x.id] === 'ok' ? 'Approved' : done[x.id] === 'back' ? 'Sent back' : `${naira(tot(x))} · waiting`}</span></button>)}
          </div>
          <p className="sub text-sm">{r.why}</p>
          <ul className="flex flex-col gap-2">
            {r.lines.map((l) => { const n = qty(l); return (
              <li key={l[0]} className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3.5">
                <span className="flex min-w-40 flex-1 flex-col"><span className="font-semibold">{l[1]}</span><span className="sub text-[13px]">{l[2]}</span></span>
                <span className="flex items-center gap-1">
                  <button type="button" disabled={!!state} aria-label={`Less ${l[1]}`} className="h-9 w-9 rounded-lg border border-line bg-white text-lg disabled:opacity-50" onClick={() => setLine(l, n - l[4])}>−</button>
                  <span className="w-14 text-center font-mono">{n}</span>
                  <button type="button" disabled={!!state} aria-label={`More ${l[1]}`} className="h-9 w-9 rounded-lg border border-line bg-white text-lg disabled:opacity-50" onClick={() => setLine(l, n + l[4])}>+</button>
                </span>
                <span className="flex w-24 flex-col text-right"><span className="font-mono font-semibold">{naira(n * l[5])}</span>{n !== l[3] && <span className="text-xs text-[#8A3F0E]">was {l[3]}</span>}</span>
              </li>
            ) })}
          </ul>
          <p className="flex justify-between border-t border-rule pt-3 text-lg font-semibold"><span>Total</span><span className="font-mono">{naira(tot(r))}</span></p>
          {!state ? (
            <div className="flex gap-2">
              <button type="button" className={btn.secondary} onClick={async () => { if (await confirm({ title: 'Send this request back?', body: 'Pharmacy gets it back to change.', yes: 'Send back' })) { setDone({ ...done, [r.id]: 'back' }) } }}>Send back</button>
              <button type="button" className={`${btn.primary} flex-1`} onClick={async () => { if (await confirm({ title: 'Approve this order?', body: 'Pharmacy can buy it once you approve.', yes: 'Approve' })) { setDone({ ...done, [r.id]: 'ok' }) } }}>{changed ? 'Approve with changes' : `Approve ${naira(tot(r))}`}</button>
            </div>
          ) : (
            <p role="status" className={`flex items-center gap-3 rounded-xl p-3 text-sm ${state === 'ok' ? 'bg-accent-soft' : 'bg-[#FFF3E8] text-[#5C2507]'}`}>
              <span className="flex-1">{state === 'ok' ? `✓ Approved. ${r.who} is told, and the order goes to the store.` : `Sent back to ${r.who} to change and ask again.`}</span>
              <button type="button" className="font-semibold underline" onClick={() => { const d = { ...done }; delete d[r.id]; setDone(d) }}>Undo</button>
            </p>
          )}
        </Panel>
        <Panel label="About to run out" className="self-start">
          <Title>About to run out</Title>
          <ul className="flex flex-col gap-3">
            {LOW.map(([id, n, days, where]) => { const rq = IN_REQ[id], d = rq ? done[rq] : undefined, hot = days <= 4; return (
              <li key={id} className="flex flex-col gap-1">
                <span className="flex justify-between text-sm"><span className="font-semibold">{n} · {where}</span><span className={hot ? 'font-semibold text-[#8A3F0E]' : 'sub'}>{days} days</span></span>
                <span className="h-1.5 rounded-full bg-mist"><span className={`block h-full rounded-full ${hot ? 'bg-kola' : 'bg-accent/50'}`} style={{ width: `${(days / 14) * 100}%` }} /></span>
                <span className={`text-xs ${!rq ? 'font-semibold text-[#8A3F0E]' : d === 'ok' ? 'text-accent' : 'sub'}`}>{!rq ? 'Nobody has asked yet' : d === 'ok' ? `Approved in ${rq}` : d === 'back' ? `Sent back · ${rq}` : `Asked in ${rq} · waiting for you`}</span>
              </li>
            ) })}
          </ul>
          <p className="sub text-[13px]">Days left come from how much was used in the last 2 weeks.</p>
        </Panel>
      </div>
    </>
  )
}

const StockPage = () => (isLive ? <StockLive /> : <StockDemo />)

export default StockPage
