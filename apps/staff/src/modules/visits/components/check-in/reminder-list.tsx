import { ErrorCard, Loading } from '@ilera/ui'
import { Note, Panel, Pill, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { useMissedForecast, useTextReminder } from '../../hooks/use-visits'
import type { ForecastBooking } from '../../types'
import { CallButton } from '@/modules/records'
import { shortDate } from '@/lib/format'

const TEXT: Record<NonNullable<ForecastBooking['text']>, string> = {
  SENT: 'Text sent', FAILED: 'Text failed: call them', OFF: 'Texts are off: call them', NO_NUMBER: 'No phone number on file',
}

// One text per visit, only for patients who said yes to text reminders. The rest get a call.
const TextButton = ({ b }: { b: ForecastBooking }) => {
  const send = useTextReminder()
  if (b.text) return <Pill tone={b.text === 'SENT' ? 'safe' : 'alarm'}>{TEXT[b.text]}</Pill>
  if (!b.textOk) return <span className="sub text-xs">No texts: call</span>
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" className={btn.small} disabled={send.isPending} onClick={() => send.mutate(b.appointmentId)}>Send a text</button>
      {send.isError && <Note tone="alarm">{send.error.message}</Note>}
    </span>
  )
}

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
                <TextButton b={b} />
                <CallButton patientId={b.patientId} />
              </li>
            ))}
          </ul>
        )}
      <p className="sub text-xs">
        {f.data.usualRate != null ? `Usually ${Math.round(f.data.usualRate * 100)}% of bookings are missed. ` : 'Too few past bookings for a usual rate yet. '}
        A guess from past bookings to plan reminder calls, never a reason to treat anyone differently. Call shows the number, and is logged. Everyone who said yes to reminders also gets a text at 17:00 the evening before.
      </p>
    </Panel>
  )
}

export default ReminderList
