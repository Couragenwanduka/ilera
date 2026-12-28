import { useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note } from '@/components/ui'
import { useClearScheme, useHmos, useSetScheme } from '../hooks/use-billing'
import type { Scheme } from '../types'

// The patient's HMO or NHIA scheme. Only lines added after it is saved are split.
const SchemeBox = ({ patientId, scheme }: { patientId: string; scheme: Scheme | null | undefined }) => {
  const hmos = useHmos()
  const set = useSetScheme()
  const clear = useClearScheme()
  const [open, setOpen] = useState(false)
  const [hmoId, setHmoId] = useState(scheme?.hmoId ?? '')
  const [enrolee, setEnrolee] = useState(scheme?.enroleeNumber ?? '')
  const active = (hmos.data ?? []).filter((h) => h.active)
  const err = set.error ?? clear.error

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-desk p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">HMO / NHIA:</span>
        <span className="flex-1">{scheme ? <>{scheme.name} · <span className="font-mono">{scheme.enroleeNumber}</span></> : 'None on file'}</span>
        {!open && <button type="button" className={btn.small} onClick={() => setOpen(true)}>{scheme ? 'Change' : 'Add'}</button>}
        {!open && scheme && <button type="button" className={btn.small} disabled={clear.isPending} onClick={() => clear.mutate(patientId)}>Remove</button>}
      </div>
      {open && (
        active.length === 0 ? <p className="sub text-sm">No schemes yet. The admin adds them on Money.</p> : (
          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); set.mutate({ patientId, hmoId, enroleeNumber: enrolee.trim() }, { onSuccess: () => setOpen(false) }) }}>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">Scheme
                <select className={inputCls} value={hmoId} onChange={(e) => setHmoId(e.target.value)}>
                  <option value="">Choose…</option>
                  {active.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">Enrolee number
                <input className={inputCls} value={enrolee} maxLength={40} onChange={(e) => setEnrolee(e.target.value)} />
              </label>
            </div>
            <p className="sub text-[13px]">Lines already on the bill stay as they are. New lines split by the shares the admin set.</p>
            <div className="flex gap-2">
              <button className={btn.small} disabled={!hmoId || !enrolee.trim() || set.isPending}>Save</button>
              <button type="button" className={btn.small} onClick={() => setOpen(false)}>Cancel</button>
            </div>
          </form>
        )
      )}
      {err && <Note tone="alarm">{err.message}</Note>}
    </div>
  )
}

export default SchemeBox
