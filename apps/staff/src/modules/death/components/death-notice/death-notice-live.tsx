import { ErrorCard, Loading } from '@ilera/ui'
import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { btn } from '@/components/styles'
import { useStaff } from '@/lib/session'
import { useDeath } from '../../hooks/use-death'

/** "28 December 2026, 14:05" in Lagos. A notice needs the year, unlike the screens. */
const lagosFull = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

const GENDER: Record<string, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', UNKNOWN: 'Not recorded' }

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[180px_1fr] gap-3 border-t border-rule py-2.5 text-[15px]">
    <dt className="sub">{label}</dt>
    <dd className="m-0">{children}</dd>
  </div>
)

// A printable page made only from what the doctor signed. It is Ìlera's own record, not the official certificate.
const DeathNoticeLive = () => {
  const { id } = useParams()
  const me = useStaff()
  const death = useDeath(id ?? null)
  const [openedAt] = useState(() => new Date().toISOString())
  if (death.isPending) return <Loading label="Loading the death record" />
  if (death.isError) return <ErrorCard title="We could not load this death record." body={death.error.message} />
  const d = death.data
  const place = d.ward ? `${d.ward}${d.bed ? `, ${d.bed}` : ''}` : 'Emergency'

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex justify-end gap-2 print:hidden">
        <Link to={me?.role === 'Admin' ? `/admin/death-certificate/${d.id}` : `/death-certificate/${d.id}`} className={btn.secondary}>Certificate of cause of death</Link>
        <button type="button" className={btn.primary} onClick={() => window.print()}>Print</button>
      </div>
      <article aria-label="Death notice" className="death-notice panel flex flex-col gap-4 p-8">
        <header className="flex items-start justify-between gap-4">
          <div>
            <p className="sub text-sm font-semibold">Ìlera hospital</p>
            <h1 className="font-display text-2xl font-bold">Record of death</h1>
          </div>
          <p className="text-right font-mono text-sm">{d.reference}</p>
        </header>
        <p className="text-sm">The hospital's record of a death confirmed by its doctors. It is not the official death certificate.</p>
        <dl className="m-0">
          <Row label="Name">{d.patient?.name ?? d.description ?? 'Not known yet'}</Row>
          <Row label="Hospital number">{d.patient ? <span className="font-mono">{d.patient.hospitalNumber}</span> : 'Record not linked yet'}</Row>
          {d.patient && <Row label="Age and sex">{d.patient.age != null ? `${d.patient.age} years` : 'Age not recorded'} · {GENDER[d.patient.gender] ?? d.patient.gender}</Row>}
          <Row label="Date and time of death">{lagosFull(d.diedAt)}</Row>
          <Row label="Place">{place}</Row>
          <Row label="Confirmed by">{d.confirmedBy ?? 'Not shown'}</Row>
          <Row label="Checked with">{d.checkedWith ?? 'Not shown'}</Row>
          <Row label="Cause, in the doctor's words">{d.cause ?? <span className="sub">Shown to doctors and nurses only.</span>}</Row>
          <Row label="Police or coroner told">{d.needsPolice ? `Yes${d.policeReference ? ` · report ${d.policeReference}` : ''}` : 'No'}</Row>
          <Row label="Signed">{lagosFull(d.signedAt)}</Row>
        </dl>
        <footer className="sub border-t border-rule pt-3 text-xs">
          Printed {lagosFull(openedAt)}{me ? ` by ${me.name}` : ''}. Made from the signed record, which can't be changed.
        </footer>
      </article>
    </div>
  )
}

export default DeathNoticeLive
