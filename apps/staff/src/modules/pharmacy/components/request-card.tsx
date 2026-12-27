import type { ReactNode } from 'react'
import { lagosDay, lagosTime, naira } from '@/lib/format'
import type { RestockRequest } from '../types'
import RestockStatusPill from './restock-status'

const RequestCard = ({ r, children }: { r: RestockRequest; children?: ReactNode }) => (
  <div className="flex flex-col gap-2 rounded-2xl border border-rule p-3.5">
    <span className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{r.reference} <span className="sub text-sm font-normal">· {r.askedBy}, {lagosDay(r.askedAt)} {lagosTime(r.askedAt)}</span></span><RestockStatusPill s={r.status} /></span>
    <ul className="text-sm">{r.lines.map((l) => (
      <li key={l.id} className="flex justify-between gap-2"><span>{l.medicine} <span className="sub">· {l.inStock} left{l.daysLeft != null ? `, about ${l.daysLeft} days` : ''}</span></span>
        <span className="font-mono">{l.approvedQty != null && l.approvedQty !== l.askedQty ? <><s className="sub">{l.askedQty}</s> {l.approvedQty}</> : l.askedQty}{l.receivedQty != null ? ` · got ${l.receivedQty}` : ''}</span></li>
    ))}</ul>
    {r.note && <p className="sub text-[13px]">“{r.note}”</p>}
    {r.decisionNote && <p className="text-[13px]"><span className="font-semibold">{r.decidedBy}:</span> {r.decisionNote}</p>}
    {r.totalKobo != null && <p className="sub text-[13px]">About {naira(r.totalKobo)}</p>}
    {children}
  </div>
)

export default RequestCard
