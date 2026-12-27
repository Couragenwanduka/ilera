import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { naira } from '@/lib/format'
import { useAskRestock, useCancelRestock, useReceiveRestock, useRestock, useRestockSuggestions } from '../../hooks/use-pharmacy'
import type { RestockRequest } from '../../types'
import RequestCard from '../request-card'

const Receive = ({ r, onDone }: { r: RestockRequest; onDone: () => void }) => {
  const receive = useReceiveRestock()
  const [lines, setLines] = useState(() => r.lines.map((l) => ({ lineId: l.id, quantity: l.approvedQty ?? l.askedQty, batchNo: '', expiresOn: '' })))
  const set = (i: number, k: 'quantity' | 'batchNo' | 'expiresOn', v: string) => setLines(lines.map((l, j) => (j === i ? { ...l, [k]: k === 'quantity' ? Math.max(0, Number(v) || 0) : v } : l)))
  const ready = lines.every((l) => l.quantity === 0 || (l.batchNo.trim() && l.expiresOn))
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-desk p-3">
      <p className="text-sm font-semibold">What came in? Each batch needs its number and expiry date.</p>
      {r.lines.map((l, i) => (
        <div key={l.id} className="grid items-end gap-2 sm:grid-cols-[1fr_90px_130px_150px]">
          <span className="text-sm">{l.medicine} <span className="sub">· approved {l.approvedQty ?? l.askedQty}</span></span>
          <label className="flex flex-col text-xs font-semibold">Came<input type="number" min={0} className={inputCls} value={lines[i].quantity} onChange={(e) => set(i, 'quantity', e.target.value)} /></label>
          <label className="flex flex-col text-xs font-semibold">Batch<input className={inputCls} value={lines[i].batchNo} onChange={(e) => set(i, 'batchNo', e.target.value)} disabled={!lines[i].quantity} maxLength={40} /></label>
          <label className="flex flex-col text-xs font-semibold">Expires<input type="date" className={inputCls} value={lines[i].expiresOn} onChange={(e) => set(i, 'expiresOn', e.target.value)} disabled={!lines[i].quantity} /></label>
        </div>
      ))}
      {receive.isError && <Note tone="alarm">{receive.error.message}</Note>}
      <div className="flex gap-2">
        <button type="button" className={btn.primary} disabled={!ready || receive.isPending}
          onClick={() => receive.mutate({ id: r.id, lines: lines.map((l) => (l.quantity ? { ...l, batchNo: l.batchNo.trim() } : { lineId: l.lineId, quantity: 0 })) }, { onSuccess: onDone })}>Add to stock</button>
        <button type="button" className={btn.secondary} onClick={onDone}>Not yet</button>
      </div>
    </div>
  )
}

// The pharmacist asks for stock from what is running low, then books it in when it arrives.
const RestockLive = () => {
  const confirm = useConfirm()
  const board = useRestock()
  const sugg = useRestockSuggestions()
  const ask = useAskRestock()
  const cancel = useCancelRestock()
  const [qty, setQty] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const [receiving, setReceiving] = useState<string | null>(null)
  if (board.isPending) return <Loading label="Loading restock" />
  if (board.isError) return <ErrorCard title="We could not load restock." body={board.error.message} />
  const picked = (sugg.data ?? []).map((s) => ({ s, q: qty[s.medicineId] ?? s.suggestedQty })).filter((x) => x.q > 0)
  const send = () => ask.mutate({ lines: picked.map((x) => ({ medicineId: x.s.medicineId, quantity: x.q })), note: note.trim() || undefined }, { onSuccess: () => { setQty({}); setNote('') } })

  return (
    <>
      <PageHead kicker={`Received this month: ${naira(board.data.receivedThisMonthKobo)}`} title="Restock" />
      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Panel label="Running low">
          <Title right={<span className="sub text-xs">Set to 0 to leave out</span>}>Running low</Title>
          {sugg.isPending ? <Loading label="Checking stock" /> : sugg.data?.length ? (
            <>
              <ul className="flex flex-col gap-2">{sugg.data.map((s) => (
                <li key={s.medicineId} className="flex items-center gap-3 rounded-2xl bg-desk p-3">
                  <span className="flex flex-1 flex-col"><span className="font-semibold">{s.medicine}</span><span className="sub text-[13px]">{s.inStock} left{s.daysLeft != null ? ` · about ${s.daysLeft} days` : ''}{s.perDay ? ` · ${s.perDay.toFixed(1)} a day` : ''}</span></span>
                  <input type="number" min={0} aria-label={`How many ${s.medicine}`} className={`${inputCls} w-24`} value={qty[s.medicineId] ?? s.suggestedQty} onChange={(e) => setQty({ ...qty, [s.medicineId]: Math.max(0, Number(e.target.value) || 0) })} />
                </li>
              ))}</ul>
              <input aria-label="Note for admin" placeholder="Note for admin (optional)" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
              {ask.isError && <Note tone="alarm">{ask.error.message}</Note>}
              <button type="button" className={btn.primary} disabled={!picked.length || ask.isPending} onClick={send}>Ask for {picked.length} {picked.length === 1 ? 'medicine' : 'medicines'}</button>
            </>
          ) : <p className="sub text-sm">Nothing is running low, or it is already asked for.</p>}
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="Open requests">
            <Title>Open requests</Title>
            {cancel.isError && <Note tone="alarm">{cancel.error.message}</Note>}
            {board.data.open.length ? <ul className="flex flex-col gap-2">{board.data.open.map((r) => (
              <li key={r.id}><RequestCard r={r}>
                {r.status === 'ASKED' && <button type="button" className={`${btn.small} self-start`} onClick={async () => { if (await confirm({ title: `Cancel ${r.reference}?`, body: 'Admin will no longer see it.', yes: 'Cancel it', no: 'Keep it' })) cancel.mutate(r.id) }}>Cancel</button>}
                {r.status === 'APPROVED' && (receiving === r.id ? <Receive r={r} onDone={() => setReceiving(null)} /> : <button type="button" className={`${btn.small} self-start`} onClick={() => setReceiving(r.id)}>It arrived</button>)}
              </RequestCard></li>
            ))}</ul> : <p className="sub text-sm">No open requests.</p>}
          </Panel>
          <Panel label="Recent">
            <Title>Recent</Title>
            {board.data.recent.length ? <ul className="flex flex-col gap-2">{board.data.recent.map((r) => <li key={r.id}><RequestCard r={r} /></li>)}</ul> : <p className="sub text-sm">Nothing in the last weeks.</p>}
          </Panel>
        </div>
      </div>
    </>
  )
}

export default RestockLive
