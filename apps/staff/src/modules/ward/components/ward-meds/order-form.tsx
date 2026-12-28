import { useState } from 'react'
import { Choice } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { useMedicines } from '@/modules/pharmacy'
import { useOrderMed } from '../../hooks/use-ward'
import Select from '@/components/select'

const EMPTY = { medicineId: '', dose: '', route: 'by mouth', times: '', why: '', checkFirst: '', kind: 'FIXED' as 'FIXED' | 'PRN', every: '', most: '', units: '1' }

// A new ward medicine. The doctor writes the dose, the times or the as-needed limits; Ìlera suggests none of them.
const OrderForm = ({ admissionId }: { admissionId: string }) => {
  const medicines = useMedicines()
  const order = useOrderMed()
  const [f, setF] = useState(EMPTY)
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))
  const times = f.times.split(/[\s,]+/).filter(Boolean)
  const timesOk = times.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
  const prn = f.kind === 'PRN'
  const ok = f.medicineId && f.dose.trim() && f.route.trim() && Number(f.units) >= 1
    && (prn ? Number(f.every) >= 1 && Number(f.most) >= 1 : times.length > 0 && timesOk)

  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => {
      e.preventDefault()
      order.mutate({
        admissionId, medicineId: f.medicineId, dose: f.dose.trim(), route: f.route.trim(), times: prn ? [] : times, why: f.why.trim(), checkFirst: f.checkFirst.trim(),
        prn, prnEveryHours: prn ? Number(f.every) : null, prnMaxADay: prn ? Number(f.most) : null, unitsPerDose: Number(f.units),
      }, { onSuccess: () => setF(EMPTY) })
    }}>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Medicine
        <Select value={f.medicineId} onChange={(v) => set('medicineId')({ target: { value: v } })} placeholder="Pick a medicine"
          options={(medicines.data ?? []).map((m) => ({ value: m.id, label: `${m.name} ${m.strength} · ${m.form}` }))} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Dose<input className={inputCls} maxLength={40} value={f.dose} onChange={set('dose')} placeholder="e.g. 500 mg" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Route<input className={inputCls} maxLength={40} value={f.route} onChange={set('route')} /></label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Units from the cupboard per dose<input inputMode="numeric" className={inputCls} value={f.units} onChange={(e) => setF((x) => ({ ...x, units: e.target.value.replace(/\D/g, '').slice(0, 2) }))} /></label>
      </div>
      <Choice label="When" value={f.kind} onChange={(kind) => setF((x) => ({ ...x, kind }))}
        options={[{ value: 'FIXED', label: 'Fixed times' }, { value: 'PRN', label: 'As needed' }]} />
      {prn ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-semibold">At least this many hours apart
            <input inputMode="numeric" className={inputCls} value={f.every} onChange={(e) => setF((x) => ({ ...x, every: e.target.value.replace(/\D/g, '').slice(0, 2) }))} /></label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">At most this many in 24 hours
            <input inputMode="numeric" className={inputCls} value={f.most} onChange={(e) => setF((x) => ({ ...x, most: e.target.value.replace(/\D/g, '').slice(0, 2) }))} /></label>
        </div>
      ) : (
        <label className="flex flex-col gap-1.5 text-sm font-semibold">Times, 24-hour clock
          <input className={inputCls} value={f.times} onChange={set('times')} placeholder="e.g. 08:00, 20:00" aria-invalid={!timesOk} />
          {!timesOk && <span className="text-sm font-normal text-alarm">! Write each time as HH:MM, e.g. 08:00.</span>}
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">What it is for (optional)<input className={inputCls} maxLength={120} value={f.why} onChange={set('why')} /></label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Check before giving (optional)<input className={inputCls} maxLength={200} value={f.checkFirst} onChange={set('checkFirst')} /></label>
      {order.isError && <p role="alert" className="text-sm text-alarm">! {order.error.message}</p>}
      <button className={`${btn.primary} self-start`} disabled={!ok || order.isPending}>{order.isPending ? 'Saving…' : 'Order it'}</button>
    </form>
  )
}

export default OrderForm
