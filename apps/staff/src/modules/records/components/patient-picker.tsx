import { useState } from 'react'
import { Avatar, Pill } from '@/components/ui'
import { inputCls } from '@/components/styles'
import { usePatientSearch } from '../hooks/use-records'
import { patientLine } from '../lib/format'
import type { PatientSummary } from '../types'
import { initials } from '@/lib/format'

const PatientPicker = ({ today, patient, onPick }: { today: PatientSummary[]; patient: PatientSummary | null; onPick: (p: PatientSummary) => void }) => {
  const [q, setQ] = useState('')
  const found = usePatientSearch(q)
  return (
    <>
      {today.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Today's patients">
          {today.map((p) => (
            <button key={p.id} type="button" aria-pressed={patient?.id === p.id} onClick={() => onPick(p)}
              className={`flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold ${patient?.id === p.id ? 'bg-indigo text-white' : 'border border-line bg-white text-ink'}`}>
              {p.name}{p.allergies.length > 0 && <span className={patient?.id === p.id ? '' : 'text-alarm'}>!</span>}
            </button>
          ))}
        </div>
      )}
      <label className="flex flex-col gap-1.5 text-sm font-semibold">Someone else
        <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or hospital number" autoComplete="off" />
      </label>
      {found.data && q.trim().length >= 2 && (
        <ul className="flex flex-col rounded-xl border border-line bg-white">
          {found.data.length === 0 && <li className="sub px-3.5 py-2.5 text-sm">Nobody matches that.</li>}
          {found.data.map((p) => (
            <li key={p.id}><button type="button" className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm hover:bg-desk"
              onClick={() => { onPick(p); setQ('') }}>
              <span className="font-semibold">{p.name}</span><span className="sub font-mono text-xs">{p.hospitalNumber}</span></button></li>
          ))}
        </ul>
      )}
      {patient && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3">
          <Avatar ini={initials(patient.name)} size={36} />
          <span className="flex flex-1 flex-col"><span className="font-semibold">{patient.name}</span><span className="sub text-[13px]">{patientLine(patient)} · <span className="font-mono">{patient.hospitalNumber}</span></span></span>
          {patient.allergies.map((a) => <Pill key={a} tone="alarm">! {a}</Pill>)}
        </div>
      )}
    </>
  )
}

export default PatientPicker
