import { ErrorCard, Loading } from '@ilera/ui'
import { Panel, Pill, Title } from '@/components/ui'
import { useMissedForecast } from '../../hooks/use-visits'
import { shortDate } from '@/lib/format'

// Next week's bookings, those worth a reminder call first. A guess from past bookings, for
// planning calls only: never a reason to treat anyone differently.
const ReminderList = () => {
  const f = useMissedForecast()
  if (f.isPending) return <Loading label="Loading next week's bookings" />
  if (f.isError) return <ErrorCard title="We could not load next week's bookings." body={f.error.message} />
  const remind = f.data.bookings.filter((b) => b.remind)
  return (
    <Panel label="Worth a reminder">
      <Title right={<span className="sub text-sm">next 7 days</span>}>Worth a reminder call</Title>
      {remind.length === 0
        ? <p className="sub text-sm">{f.data.bookings.length ? `${f.data.bookings.length} booked; nobody stands out.` : 'Nobody is booked for the coming week yet.'}</p>
        : (
          <ul className="flex flex-col">
            {remind.map((b) => (
              <li key={b.appointmentId} className="flex flex-wrap items-center gap-2 border-b border-rule py-2.5 last:border-0">
                <span className="w-32 font-mono text-sm">{shortDate(b.date)} {b.time}</span>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{b.patient}</span><span className="sub text-xs"><span className="font-mono">{b.hospitalNumber}</span> · {b.doctor}</span></span>
                <Pill tone="kola">Missed {b.missedBefore} of {b.missedBefore + b.keptBefore}{b.chance != null ? ` · about ${Math.round(b.chance * 100)}%` : ''}</Pill>
              </li>
            ))}
          </ul>
        )}
      <p className="sub text-xs">
        {f.data.usualRate != null ? `Usually ${Math.round(f.data.usualRate * 100)}% of bookings are missed. ` : 'Too few past bookings for a usual rate yet. '}
        A guess from past bookings to plan reminder calls, never a reason to treat anyone differently. The phone number is in the patient's record.
      </p>
    </Panel>
  )
}

export default ReminderList
