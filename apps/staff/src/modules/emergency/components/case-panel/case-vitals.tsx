import { useState, type FormEvent } from 'react'
import { btn, inputCls } from '@/components/styles'
import { News2Pill, type NewReading } from '@/modules/visits'
import { lagosTime } from '@/lib/format'
import { useCaseVitals } from '../../hooks/use-er'
import type { ErCase } from '../../types'

const num = (v: string) => (v.trim() === '' ? undefined : Number(v))

// The latest readings and a quick form for a new set, scored with NEWS2 by the API.
const CaseVitals = ({ c }: { c: ErCase }) => {
  const save = useCaseVitals()
  const [f, setF] = useState({ systolic: '', diastolic: '', pulse: '', spo2: '', respRate: '', temperature: '' })
  const last = c.readings[0]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const reading: NewReading = {
      systolic: num(f.systolic), diastolic: num(f.diastolic), pulse: num(f.pulse), spo2: num(f.spo2), respRate: num(f.respRate), temperature: num(f.temperature), send: true,
    }
    save.mutate({ id: c.id, reading }, { onSuccess: () => setF({ systolic: '', diastolic: '', pulse: '', spo2: '', respRate: '', temperature: '' }) })
  }
  const tile = (label: string, value: string | null) => (
    <div className="rounded-2xl bg-desk p-3"><dt className="sub text-xs font-semibold">{label}</dt><dd className="font-mono text-2xl">{value ?? '–'}</dd></div>
  )
  return (
    <>
      {last ? (
        <>
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {tile('Pulse', last.pulse != null ? String(last.pulse) : null)}
            {tile('BP', last.systolic != null ? `${last.systolic}/${last.diastolic ?? '–'}` : null)}
            {tile('Oxygen', last.spo2 != null ? `${last.spo2}%` : null)}
            {tile('Breaths', last.respRate != null ? String(last.respRate) : null)}
          </dl>
          <p className="sub flex flex-wrap items-center gap-2 text-[13px]">{lagosTime(last.at)}{last.recordedBy ? ` · ${last.recordedBy}` : ''} <News2Pill news2={last.news2} /></p>
        </>
      ) : <p className="sub text-sm">No readings yet.</p>}
      {c.status === 'OPEN' && (
        <form onSubmit={submit} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {([['systolic', 'BP top'], ['diastolic', 'BP bottom'], ['pulse', 'Pulse'], ['spo2', 'Oxygen %'], ['respRate', 'Breaths'], ['temperature', 'Temp °C']] as const).map(([k, l]) => (
            <label key={k} className="flex flex-col gap-1 text-xs font-semibold">{l}
              <input inputMode="decimal" className={`${inputCls} px-2! font-mono`} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </label>
          ))}
          <button type="submit" className={`${btn.small} col-span-3 sm:col-span-6`} disabled={save.isPending || Object.values(f).every((v) => !v.trim())}>Add reading</button>
          {save.isError && <p role="alert" className="col-span-full text-sm text-alarm">! {save.error.message}</p>}
        </form>
      )}
    </>
  )
}

export default CaseVitals
