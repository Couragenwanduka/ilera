import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Panel, Title } from '@/components/ui'
import { naira, lagosDay } from '@/lib/format'
import { useAmbulancePrice, useSetAmbulancePrice } from '../../hooks/use-ambulance'
import type { AmbulancePrice } from '../../types'

const toKobo = (naira: string) => Math.round(Number(naira) * 100)

const Form = ({ now }: { now: AmbulancePrice | null }) => {
  const save = useSetAmbulancePrice()
  const [base, setBase] = useState(now ? String(now.baseKobo / 100) : '')
  const [perKm, setPerKm] = useState(now ? String(now.perKmKobo / 100) : '')
  const ok = base !== '' && perKm !== '' && Number(base) >= 0 && Number(perKm) >= 0
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold">Base fee (₦)
          <input inputMode="decimal" className={inputCls} value={base} onChange={(e) => setBase(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">Per km of road (₦)
          <input inputMode="decimal" className={inputCls} value={perKm} onChange={(e) => setPerKm(e.target.value)} />
        </label>
      </div>
      {save.isError && <Note tone="alarm">{save.error.message} What you typed is still here.</Note>}
      <button type="button" className={`${btn.small} self-start`} disabled={!ok || save.isPending} onClick={() => save.mutate({ baseKobo: toKobo(base), perKmKobo: toKobo(perKm) })}>Save the price</button>
    </>
  )
}

/** Finance sets the ambulance price. Trips are billed after the handover, never before. */
const PricePanel = ({ canEdit }: { canEdit: boolean }) => {
  const price = useAmbulancePrice()
  const p = price.data ?? null
  return (
    <Panel label="Ambulance price">
      <Title>Ambulance price</Title>
      {price.isPending ? <p className="sub text-sm">Loading…</p> : (
        <>
          <p className="text-sm">{p ? `${naira(p.baseKobo)} + ${naira(p.perKmKobo)} per km of road, set ${lagosDay(p.updatedAt)}.` : 'Not set: no trip is charged until it is.'}</p>
          <p className="sub text-[13px]">The road distance runs from the pickup to where the van went, worked out by the map. The fee goes on the bill after the hospital takes the handover; it never holds a van back.</p>
          {canEdit && <Form key={p?.updatedAt ?? 'none'} now={p} />}
        </>
      )}
    </Panel>
  )
}

export default PricePanel
