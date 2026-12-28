import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Panel, Title } from '@/components/ui'
import { lagosDay } from '@/lib/format'
import { billingApi } from '../../api'
import { useClaims, useHmos } from '../../hooks/use-billing'
import { kobo } from '../../lib/format'

const thisMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7)

/** What each scheme owes for a month, to send to them by hand. */
const ClaimsPanel = () => {
  const hmos = useHmos()
  const [hmoId, setHmoId] = useState('')
  const [month, setMonth] = useState(thisMonth())
  const claims = useClaims(hmoId, month)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const download = async () => {
    setSaving(true); setSaveError(null)
    try {
      const url = URL.createObjectURL(await billingApi.claimsCsv(hmoId, month))
      const a = document.createElement('a'); a.href = url; a.download = `claims-${claims.data?.hmo.replace(/[^A-Za-z0-9]+/g, '-') ?? 'scheme'}-${month}.csv`; a.click(); URL.revokeObjectURL(url)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'The download did not work. Try again.')
    } finally { setSaving(false) }
  }

  if (!hmos.data?.length) return null
  return (
    <Panel label="Claims">
      <Title>Claims</Title>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">Scheme
          <select className={inputCls} value={hmoId} onChange={(e) => setHmoId(e.target.value)}>
            <option value="">Choose…</option>
            {hmos.data.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Month<input type="month" className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} /></label>
      </div>
      {claims.isError && <Note tone="alarm">{claims.error.message}</Note>}
      {claims.data && (
        claims.data.lines.length === 0 ? <p className="sub text-sm">Nothing to claim from {claims.data.hmo} for {month}.</p> : (
          <>
            <p className="text-sm"><span className="font-semibold">{kobo(claims.data.totalKobo)}</span> from {claims.data.hmo} for {claims.data.lines.length} {claims.data.lines.length === 1 ? 'line' : 'lines'}.</p>
            <ul className="flex max-h-72 flex-col divide-y divide-rule overflow-y-auto text-sm">
              {claims.data.lines.map((l) => (
                <li key={l.chargeId} className="flex justify-between gap-3 py-2">
                  <span className="flex flex-col"><span>{l.description}</span><span className="sub text-xs">{lagosDay(l.at)} · {l.patientName} · <span className="font-mono">{l.enroleeNumber}</span></span></span>
                  <span className="font-mono">{kobo(l.hmoKobo)}</span>
                </li>
              ))}
            </ul>
            <button type="button" className={btn.small + ' self-start'} disabled={saving} onClick={download}>{saving ? 'Saving…' : 'Download as a spreadsheet'}</button>
            {saveError && <Note tone="alarm">{saveError}</Note>}
            <p className="sub text-[13px]">Ìlera does not send claims. Send this file to the scheme the way they ask for it.</p>
          </>
        )
      )}
    </Panel>
  )
}

export default ClaimsPanel
