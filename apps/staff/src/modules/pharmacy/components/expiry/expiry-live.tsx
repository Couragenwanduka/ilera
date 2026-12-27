import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, PageHead, Panel, Pill, Title } from '@/components/ui'
import { shortDate } from '@/lib/format'
import { useExpiry, useWriteOff } from '../../hooks/use-pharmacy'
import type { Batch, WriteOffReason } from '../../types'

const RANGES: Array<[string, number]> = [['2 weeks', 14], ['1 month', 30], ['90 days', 90]]
const REASONS: Array<[WriteOffReason, string]> = [['EXPIRED', 'Out of date'], ['DAMAGED', 'Damaged'], ['SENT_BACK', 'Sent back to the store']]
const tone = (b: Batch) => (b.expired || b.daysLeft <= 14 ? 'bg-alarm' : b.daysLeft <= 30 ? 'bg-kola' : 'bg-accent')

const WriteOff = ({ b, onDone }: { b: Batch; onDone: () => void }) => {
  const confirm = useConfirm()
  const w = useWriteOff()
  const [qty, setQty] = useState(b.left)
  const [reason, setReason] = useState<WriteOffReason>(b.expired ? 'EXPIRED' : 'SENT_BACK')
  const [note, setNote] = useState('')
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-white p-3">
      <div className="grid gap-2 sm:grid-cols-[90px_1fr]">
        <label className="flex flex-col text-xs font-semibold">How many<input type="number" min={1} max={b.left} className={inputCls} value={qty} onChange={(e) => setQty(Math.min(b.left, Math.max(1, Number(e.target.value) || 1)))} /></label>
        <label className="flex flex-col text-xs font-semibold">Why<select className={inputCls} value={reason} onChange={(e) => setReason(e.target.value as WriteOffReason)}>{REASONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <input aria-label="Note" placeholder="Note (optional)" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
      {w.isError && <Note tone="alarm">{w.error.message}</Note>}
      <div className="flex gap-2">
        <button type="button" className={btn.primary} disabled={w.isPending}
          onClick={async () => { if (await confirm({ title: `Take ${qty} ${b.medicine} off the shelf?`, body: 'They come out of stock and the count goes down. This is logged.', yes: 'Take off' })) w.mutate({ id: b.id, quantity: qty, reason, note: note.trim() || undefined }, { onSuccess: onDone }) }}>Take off the shelf</button>
        <button type="button" className={btn.secondary} onClick={onDone}>Cancel</button>
      </div>
    </div>
  )
}

// Batches running out of date, soonest first, so they are used first or sent back in time.
const ExpiryLive = () => {
  const [days, setDays] = useState(90)
  const [open, setOpen] = useState<string | null>(null)
  const e = useExpiry(days)
  return (
    <>
      <PageHead kicker="Use the oldest first. Take out what is out of date." title="Expiry" right={
        <div role="tablist" aria-label="Range" className="flex gap-1.5">{RANGES.map(([l, n]) => <button key={n} role="tab" type="button" aria-selected={days === n} onClick={() => setDays(n)} className={`h-10 rounded-full px-4 text-sm ${days === n ? 'bg-ink font-semibold text-white' : 'chip'}`}>{l}</button>)}</div>
      } />
      {e.isPending && <Loading label="Loading batches" />}
      {e.isError && <ErrorCard title="We could not load batches." body={e.error.message} />}
      {e.data && (
        <>
          <dl className="grid grid-cols-3 gap-3">
            {([[e.data.toWatch, `run out of date in ${days} days`], [e.data.expired, 'batches already out of date'], [e.data.unitsExpired, 'units out of date on the shelf']] as const).map(([n, l], i) => (
              <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i > 0 && n > 0 ? 'text-alarm' : ''}`}>{n}</dd><dt className="sub text-sm">{l}</dt></div>
            ))}
          </dl>
          <Panel label="Batches">
            <Title>Batches</Title>
            {e.data.batches.length ? (
              <ul className="flex flex-col gap-2">
                {e.data.batches.map((b) => (
                  <li key={b.id} className="flex flex-col gap-2 rounded-2xl bg-desk p-3.5">
                    <span className="flex flex-wrap items-center gap-3">
                      <span className={`h-3 w-3 flex-none rounded-full ${tone(b)}`} aria-hidden="true" />
                      <span className="flex flex-1 flex-col"><span className="font-semibold">{b.medicine}</span><span className="sub font-mono text-xs">{b.batchNo}{b.shelf ? ` · shelf ${b.shelf}` : ''} · {b.left} left</span></span>
                      {b.expired ? <Pill tone="alarm">Out of date {shortDate(b.expiresOn)}</Pill> : <Pill tone={b.daysLeft <= 30 ? 'kola' : 'muted'}>{b.daysLeft} days · {shortDate(b.expiresOn)}</Pill>}
                      {open !== b.id && <button type="button" className={btn.small} onClick={() => setOpen(b.id)}>Take off</button>}
                    </span>
                    {open === b.id && <WriteOff b={b} onDone={() => setOpen(null)} />}
                  </li>
                ))}
              </ul>
            ) : <p className="sub text-sm">Nothing runs out of date in this time.</p>}
          </Panel>
        </>
      )}
    </>
  )
}

export default ExpiryLive
