import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Panel, Title } from '@/components/ui'
import { lagosTime, lagosWeekday } from '@/lib/format'
import { useCloseTheatre, useClosures, useReopenTheatre, useTheatres } from '../../hooks/use-admin'

/** "2026-12-29T08:00" typed in Lagos (UTC+1 all year) to an instant. */
const fromLagos = (local: string) => `${local}:00+01:00`

// Close a theatre (or all) for cleaning, repairs or a holiday. Booking times skip it.
const ClosuresPanel = () => {
  const confirm = useConfirm()
  const theatres = useTheatres()
  const closures = useClosures()
  const close = useCloseTheatre()
  const reopen = useReopenTheatre()
  const [theatre, setTheatre] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const ready = from && to && reason.trim()
  const err = close.error ?? reopen.error

  return (
    <Panel label="Theatre closures">
      <Title>Theatre closures</Title>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
        e.preventDefault()
        const name = theatres.data?.find((t) => t.id === theatre)?.name ?? 'every theatre'
        if (await confirm({ title: `Close ${name}?`, body: 'Doctors can’t book it then. Surgeries already booked must be moved first.', yes: 'Close it' })) {
          close.mutate({ theatreId: theatre || null, from: fromLagos(from), to: fromLagos(to), reason: reason.trim() }, { onSuccess: () => { setFrom(''); setTo(''); setReason('') } })
        }
      }}>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Theatre
          <select className={inputCls} value={theatre} onChange={(e) => setTheatre(e.target.value)}>
            <option value="">Every theatre</option>
            {theatres.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Why
          <input className={inputCls} maxLength={160} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Deep clean, light being fixed" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">From, Lagos time
          <input type="datetime-local" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Until
          <input type="datetime-local" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className={`${btn.primary} sm:col-span-2`} disabled={!ready || close.isPending}>{close.isPending ? 'Saving…' : 'Close it'}</button>
      </form>
      {err && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{err.message}</p>}
      {closures.isPending && <Loading label="Loading closures" />}
      {closures.isError && <ErrorCard title="We could not load closures." body={closures.error.message} />}
      {closures.data?.length === 0 && <p className="sub text-sm">No closures coming up.</p>}
      <ul className="flex flex-col divide-y divide-rule">
        {closures.data?.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5">
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-semibold">{c.theatre} · {lagosWeekday(c.from)} {lagosTime(c.from)} to {lagosWeekday(c.to)} {lagosTime(c.to)}</span>
              <span className="sub text-xs">{c.reason}{c.setBy ? ` · set by ${c.setBy}` : ''}</span>
            </span>
            <button type="button" className={btn.small} disabled={reopen.isPending} onClick={() => reopen.mutate(c.id)}>Reopen</button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export default ClosuresPanel
