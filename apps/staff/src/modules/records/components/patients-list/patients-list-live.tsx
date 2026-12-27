import { ErrorCard, Loading } from '@ilera/ui'
import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router'
import { Avatar, PageHead, Pill } from '@/components/ui'
import { inputCls } from '@/components/styles'
import { initials, lagosDay, shortDate } from '@/lib/format'
import { useMyPatients } from '../../hooks/use-records'
import { patientLine } from '../../lib/format'

// Patients this doctor has seen or has booked, most recent first.
const PatientsLive = () => {
  const [q, setQ] = useState('')
  const query = useDeferredValue(q)
  const mine = useMyPatients(query)

  return (
    <>
      <PageHead kicker="Seen by you or booked with you" title="Patients" right={
        <input type="search" aria-label="Find a patient" placeholder="Name or PT number" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputCls} max-w-[260px]`} />
      } />
      {mine.isPending && <Loading label="Loading your patients" />}
      {mine.isError && <ErrorCard title="We could not load your patients." body={mine.error.message} />}
      {mine.data && (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="sub bg-desk/70 text-left text-xs">
                {['Patient', 'Allergies', 'Last seen', 'Next visit', 'Now'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {mine.data.map((m) => (
                <tr key={m.patient.id} className="border-t border-rule hover:bg-desk/50">
                  <th scope="row" className="px-4 py-3 text-left font-normal">
                    <Link to={`/patients/${m.patient.id}`} className="flex items-center gap-3">
                      <Avatar ini={initials(m.patient.name)} size={34} />
                      <span className="flex flex-col"><span className="font-semibold text-indigo">{m.patient.name}</span><span className="sub text-xs">{patientLine(m.patient)} · <span className="font-mono">{m.patient.hospitalNumber}</span></span></span>
                    </Link>
                  </th>
                  <td className="px-4 py-3">{m.patient.allergies.length ? <Pill tone="alarm">! {m.patient.allergies.join(', ')}</Pill> : <span className="sub">None recorded</span>}</td>
                  <td className="px-4 py-3">{m.lastSeen ? lagosDay(m.lastSeen) : <span className="sub">—</span>}</td>
                  <td className="px-4 py-3">{m.nextDate ? `${shortDate(m.nextDate)}${m.nextTime ? ` · ${m.nextTime.slice(0, 5)}` : ''}` : <span className="sub">—</span>}</td>
                  <td className="px-4 py-3">{m.onWard ? <Pill tone="kola">On {m.onWard}</Pill> : <span className="sub">—</span>}</td>
                </tr>
              ))}
              {!mine.data.length && <tr><td colSpan={5} className="sub px-4 py-8 text-center">{query ? 'No patients match. Check the spelling or the PT number.' : 'No patients yet. They show here once you see or book them.'}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export default PatientsLive
