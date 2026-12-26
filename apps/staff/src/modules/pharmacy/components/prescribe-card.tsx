import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Pill, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { useCancelPrescription, useMedicines, usePrescribe, useVisitPrescriptions } from '../hooks/use-pharmacy'
import { RX_STATUS } from '../lib/format'
import { lagosTime } from '@/lib/format'
import type { PatientSummary } from '@/modules/records'

type Line = { medicineId: string; directions: string; quantity: string }
const blank: Line = { medicineId: '', directions: '', quantity: '' }

// Prescribe for the patient with you. The API refuses a medicine that clashes with a recorded allergy.
const PrescribeCard = ({ visitId, patient }: { visitId: string; patient: PatientSummary }) => {
  const confirm = useConfirm()
  const medicines = useMedicines()
  const sent = useVisitPrescriptions(visitId)
  const prescribe = usePrescribe()
  const cancel = useCancelPrescription()
  const [lines, setLines] = useState<Line[]>([blank])
  const first = patient.name.split(' ')[0]
  const set = (i: number, l: Partial<Line>) => { prescribe.reset(); setLines((ls) => ls.map((x, j) => (j === i ? { ...x, ...l } : x))) }
  const complete = lines.every((l) => l.medicineId && l.directions.trim() && Number(l.quantity) > 0)
  const label = (id: string) => { const m = medicines.data?.find((x) => x.id === id); return m ? `${m.name} ${m.strength}` : '' }

  const send = async () => {
    if (!(await confirm({ title: `Send to the pharmacy?`, body: `${lines.map((l) => label(l.medicineId)).join(', ')} for ${patient.name}. The pharmacy can start on it straight away.`, yes: 'Send' }))) return
    prescribe.mutate(
      { patientId: patient.id, visitId, items: lines.map((l) => ({ medicineId: l.medicineId, directions: l.directions.trim(), quantity: Number(l.quantity) })) },
      { onSuccess: () => setLines([blank]) },
    )
  }

  return (
    <div className="flex flex-col gap-3 border-t border-rule pt-4">
      <Title>Medicine</Title>
      {sent.data?.map((rx) => (
        <div key={rx.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-desk px-3.5 py-2.5 text-sm">
          <span className="flex flex-1 flex-col">
            <span className="font-semibold">{rx.items.map((i) => `${i.medicine} · ${i.quantity}`).join(', ')}</span>
            <span className="sub text-[13px]"><span className="font-mono">{rx.reference}</span> · {lagosTime(rx.prescribedAt)}</span>
          </span>
          <Pill tone={RX_STATUS[rx.status].tone}>{RX_STATUS[rx.status].text}</Pill>
          {rx.status === 'NEW' && (
            <button type="button" className="text-xs font-semibold text-muted hover:text-ink" disabled={cancel.isPending}
              onClick={async () => { if (await confirm({ title: 'Cancel this prescription?', body: 'The pharmacy will not prepare it.', yes: 'Cancel it', no: 'Keep it', tone: 'alarm' })) cancel.mutate(rx.id) }}>Cancel</button>
          )}
        </div>
      ))}
      {cancel.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{cancel.error.message}</p>}

      {lines.map((l, i) => (
        <div key={i} className="grid gap-2 rounded-2xl bg-desk p-3 sm:grid-cols-[1.2fr_2fr_120px]">
          <select aria-label="Medicine" className={inputCls} value={l.medicineId} onChange={(e) => set(i, { medicineId: e.target.value })}>
            <option value="">Choose a medicine</option>
            {medicines.data?.map((m) => <option key={m.id} value={m.id}>{m.name} {m.strength} · {m.form}</option>)}
          </select>
          <input aria-label="How to take it" className={inputCls} value={l.directions} onChange={(e) => set(i, { directions: e.target.value })} placeholder="How to take it, as the label should read" />
          <input aria-label="How many" className={`${inputCls} font-mono`} inputMode="numeric" value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value.replace(/\D/g, '') })} placeholder="How many" />
          {lines.length > 1 && <button type="button" className="sub justify-self-end text-sm font-semibold sm:col-span-3" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Remove</button>}
        </div>
      ))}
      {prescribe.isError && <p role="alert" className="rounded-xl bg-[#FBE4E2] px-3.5 py-2.5 text-sm text-[#7A1A14]"><span className="font-bold">! </span>{prescribe.error.message} Nothing was sent.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {lines.length < 10 && <button type="button" className={btn.small} onClick={() => setLines([...lines, blank])}>+ Add medicine</button>}
        <span className="sub flex-1 text-[13px]">{patient.allergies.length ? `Checked against ${first}'s allergies when you send.` : 'No allergies on record.'}</span>
        <button type="button" className={btn.small} disabled={!complete || prescribe.isPending} onClick={() => { void send() }}>{prescribe.isPending ? 'Sending…' : 'Send to the pharmacy'}</button>
      </div>
    </div>
  )
}

export default PrescribeCard
