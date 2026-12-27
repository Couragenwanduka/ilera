import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import { PageHead, Panel, Pill, Title } from '@/components/ui'
import { inputCls } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { staffSession } from '@/lib/session'
import { useActivity } from '../../hooks/use-admin'
import type { ActivityKind } from '../../types'

const TABS: Array<[ActivityKind | '', string]> = [['', 'Everything'], ['RECORDS', 'Records opened'], ['MEDICINE', 'Medicine'], ['ACCESS', 'Access changes'], ['OTHER', 'Other']]
const lagosToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())

// The audit log in plain words. Read only.
const ActivityLive = () => {
  const [day, setDay] = useState(lagosToday)
  const [kind, setKind] = useState<ActivityKind | ''>('')
  const [busy, setBusy] = useState(false)
  const [dlError, setDlError] = useState<string | null>(null)
  const log = useActivity(day, kind)
  const max = Math.max(1, ...(log.data?.byHour ?? [0]))

  // The CSV needs the sign-in header, so it is fetched and saved rather than linked.
  const download = async () => {
    setBusy(true); setDlError(null)
    try {
      const res = await fetch(`/api/admin/activity.csv?day=${day}`, { headers: { Authorization: `Bearer ${staffSession.get()?.token ?? ''}` } })
      if (!res.ok) throw new Error('The download did not work. Try again.')
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a'); a.href = url; a.download = `activity-${day}.csv`; a.click(); URL.revokeObjectURL(url)
    } catch (e) { setDlError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHead kicker="Who did what, and when. Nothing here can be edited." title="Activity log" right={<>
        <input type="date" aria-label="Day" max={lagosToday()} className={`${inputCls} h-10 w-auto py-0`} value={day} onChange={(e) => setDay(e.target.value)} />
        <button type="button" className="h-10 rounded-xl border border-line bg-white px-3 text-sm font-semibold" disabled={busy} onClick={download}>{busy ? 'Saving…' : 'Download the day'}</button>
      </>} />
      {dlError && <p role="alert" className="text-sm text-alarm">! {dlError}</p>}
      <div role="tablist" aria-label="Filter" className="flex flex-wrap gap-1.5">
        {TABS.map(([k, l]) => <button key={l} role="tab" type="button" aria-selected={kind === k} onClick={() => setKind(k)} className={`h-10 rounded-full px-4 text-sm ${kind === k ? 'bg-ink font-semibold text-white' : 'chip'}`}>{l}</button>)}
      </div>
      {log.isPending && <Loading label="Loading the log" />}
      {log.isError && <ErrorCard title="We could not load the log." body={log.error.message} />}
      {log.data && (
        <>
          <Panel label="By hour">
            <Title right={<span className="sub font-mono text-sm">{log.data.total} actions</span>}>By hour</Title>
            <div className="flex h-24 items-end gap-1" role="img" aria-label={log.data.byHour.map((n, h) => `${h}:00 ${n}`).join(', ')}>
              {log.data.byHour.map((n, h) => <span key={h} className="flex-1 rounded-t bg-accent/70" style={{ height: `${(n / max) * 100}%` }} title={`${h}:00 · ${n}`} />)}
            </div>
          </Panel>
          <Panel label="Log" className="overflow-hidden p-0!">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-sm">
                <thead><tr className="sub bg-desk/70 text-left text-xs">{['Time', 'Who', 'What', 'Patient', 'From'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {log.data.lines.map((r) => (
                    <tr key={r.id} className="border-t border-rule">
                      <td className="px-4 py-3 font-mono">{lagosTime(r.at)}</td>
                      <th scope="row" className="px-4 py-3 text-left"><span className="block font-semibold">{r.who ?? 'Not signed in'}</span><span className="sub text-xs font-normal">{r.role?.toLowerCase()}</span></th>
                      <td className="px-4 py-3">{r.what}{r.status >= 400 && <> <Pill tone="alarm">refused</Pill></>}</td>
                      <td className="px-4 py-3">{r.patient ? <>{r.patient} <span className="sub font-mono text-xs">{r.hospitalNumber}</span></> : <span className="sub">—</span>}</td>
                      <td className="sub px-4 py-3 font-mono text-xs">{r.from ?? '—'}</td>
                    </tr>
                  ))}
                  {!log.data.lines.length && <tr><td colSpan={5} className="sub px-4 py-8 text-center">Nothing logged for this day.</td></tr>}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </>
  )
}

export default ActivityLive
