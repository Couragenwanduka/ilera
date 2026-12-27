import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { naira } from '@/lib/format'
import { useApproveRestock, useRestock, useSendBackRestock } from '../../hooks/use-pharmacy'
import type { RestockRequest } from '../../types'
import RequestCard from '../request-card'

const Decide = ({ r }: { r: RestockRequest }) => {
  const approve = useApproveRestock()
  const back = useSendBackRestock()
  const [q, setQ] = useState<Record<string, number>>(() => Object.fromEntries(r.lines.map((l) => [l.id, l.askedQty])))
  const [note, setNote] = useState('')
  const err = approve.error ?? back.error
  return (
    <li className="flex flex-col gap-2">
      <RequestCard r={r} />
      <p className="text-sm font-semibold">Change a number if needed. 0 leaves it out.</p>
      {r.lines.map((l) => (
        <label key={l.id} className="flex items-center justify-between gap-2 text-sm">{l.medicine}
          <input type="number" min={0} className={`${inputCls} w-24`} value={q[l.id]} onChange={(e) => setQ({ ...q, [l.id]: Math.max(0, Number(e.target.value) || 0) })} />
        </label>
      ))}
      <input aria-label="Note for the pharmacist" placeholder="Note for the pharmacist" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
      {err && <Note tone="alarm">{err.message}</Note>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn.primary} disabled={approve.isPending || Object.values(q).every((n) => n === 0)}
          onClick={() => approve.mutate({ id: r.id, lines: r.lines.map((l) => ({ lineId: l.id, quantity: q[l.id] })), note: note.trim() || undefined })}>Approve</button>
        <button type="button" className={btn.secondary} disabled={back.isPending || !note.trim()} title={note.trim() ? undefined : 'Write why first'}
          onClick={() => back.mutate({ id: r.id, note: note.trim() })}>Send back</button>
      </div>
    </li>
  )
}

// The admin's side of restock: approve, change or send back what the pharmacy asked for.
const StockLive = () => {
  const board = useRestock()
  if (board.isPending) return <Loading label="Loading requests" />
  if (board.isError) return <ErrorCard title="We could not load requests." body={board.error.message} />
  const asked = board.data.open.filter((r) => r.status === 'ASKED')
  const onWay = board.data.open.filter((r) => r.status === 'APPROVED')
  return (
    <>
      <PageHead kicker={`${asked.length} waiting · received this month ${naira(board.data.receivedThisMonthKobo)}`} title="Stock requests" />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel label="Waiting for you">
          <Title>Waiting for you</Title>
          {asked.length ? <ul className="flex flex-col gap-3">{asked.map((r) => <Decide key={r.id} r={r} />)}</ul> : <p className="sub text-sm">Nothing waiting.</p>}
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="On the way"><Title>On the way</Title>{onWay.length ? <ul className="flex flex-col gap-2">{onWay.map((r) => <li key={r.id}><RequestCard r={r} /></li>)}</ul> : <p className="sub text-sm">None.</p>}</Panel>
          <Panel label="Recent"><Title>Recent</Title>{board.data.recent.length ? <ul className="flex flex-col gap-2">{board.data.recent.map((r) => <li key={r.id}><RequestCard r={r} /></li>)}</ul> : <p className="sub text-sm">None.</p>}</Panel>
        </div>
      </div>
    </>
  )
}

export default StockLive
