import { Pill } from '@/components/ui'
import type { Prescription } from '../types'
import { patientLine } from '@/modules/records'

/** Who it is for and what goes in the bag, with the label text as the doctor wrote it. */
const RxDetails = ({ rx }: { rx: Prescription }) => (
  <>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <p className="font-display text-2xl font-bold">{rx.patient.name}</p>
        <p className="sub text-sm">{patientLine(rx.patient)} · <span className="font-mono">{rx.patient.hospitalNumber}</span></p>
      </div>
      <span className="chip rounded-lg px-2 py-0.5 font-mono text-sm">{rx.reference}</span>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {rx.patient.allergies.length ? rx.patient.allergies.map((a) => <Pill key={a} tone="alarm">! Allergic to {a}</Pill>) : <Pill tone="safe">No allergies on record</Pill>}
    </div>
    <ul className="flex flex-col gap-2">
      {rx.items.map((i) => (
        <li key={i.medicine} className="rounded-2xl border-[1.5px] border-dashed border-line p-3.5">
          <p className="flex flex-wrap justify-between gap-2 font-semibold">{i.medicine}<span className="sub font-mono text-xs font-normal">Shelf {i.shelf}</span></p>
          <p className="text-[15px]">{i.directions}</p>
          <p className="sub text-[13px]">{i.quantity} {i.form} · {rx.patient.name}</p>
        </li>
      ))}
    </ul>
  </>
)

export default RxDetails
