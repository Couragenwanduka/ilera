import { useState } from 'react'
import { useParams } from 'react-router'
import { ErrorCard, Loading } from '@ilera/ui'
import Screen from '@/components/screen'
import { hhmm } from '@/lib/time'
import { HOSPITAL } from '@/lib/demo/world'
import { useDayReply, useMyDayVisits } from '../../hooks/use-on-the-way'
import type { DayReply, MyDayVisit } from '../../types'

const MINUTES = [10, 20, 30, 45, 60, 90, 120]
const CHOICES: Array<[DayReply, string, string]> = [
  ['ON_WAY', "I'm on my way", 'I will be there in time'],
  ['LATE', "I'm running late", 'I will still come'],
  ['CANT', "I can't come", 'The clinic will offer a new time'],
]
const away = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`)
const at = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

const Said = ({ v }: { v: MyDayVisit }) => (
  <p role="status" className={`m-0 rounded-2xl px-4 py-3 text-sm font-semibold ${v.reply === 'CANT' ? 'bg-mist text-indigo' : 'bg-safe text-safe-ink'}`}>
    {v.reply === 'CANT'
      ? 'The clinic knows you can\'t come. They will message you about a new time.'
      : `The clinic knows you are about ${away(v.minutesAway ?? 0)} away${v.reply === 'LATE' ? ' and running late' : ''}. Told at ${at(v.updatedAt!)}.`}
  </p>
)

const Ask = ({ v }: { v: MyDayVisit }) => {
  const reply = useDayReply()
  const [status, setStatus] = useState<DayReply | null>(v.reply)
  const [mins, setMins] = useState<number | null>(v.minutesAway)
  const [changing, setChanging] = useState(!v.reply)
  const ready = status === 'CANT' || (status && mins != null)
  if (!changing && v.reply) {
    return (
      <>
        <Said v={v} />
        <button type="button" onClick={() => setChanging(true)} className="h-12 rounded-2xl bg-white font-semibold text-indigo">Update it</button>
      </>
    )
  }
  return (
    <>
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-2 p-0 text-[15px] font-semibold">Tell the clinic</legend>
        {CHOICES.map(([k, label, sub]) => (
          <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}
            className={`flex flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left ${status === k ? 'bg-indigo text-white' : 'bg-white'}`}>
            <span className="text-[15px] font-semibold">{label}</span>
            <span className={`text-[13px] ${status === k ? 'text-soft' : 'text-muted'}`}>{sub}</span>
          </button>
        ))}
      </fieldset>
      {status && status !== 'CANT' && (
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-[15px] font-semibold">About how far away are you?</legend>
          <div className="flex flex-wrap gap-2">
            {MINUTES.map((m) => (
              <button key={m} type="button" aria-pressed={mins === m} onClick={() => setMins(m)}
                className={`h-11 rounded-full px-4 text-sm font-semibold ${mins === m ? 'bg-indigo text-white' : 'bg-white text-ink'}`}>{away(m)}</button>
            ))}
          </div>
        </fieldset>
      )}
      {reply.isError && <ErrorCard title="That did not send." body={reply.error.message} />}
      <button type="button" disabled={!ready || reply.isPending}
        onClick={() => reply.mutate({ id: v.appointmentId, status: status!, minutesAway: status === 'CANT' ? undefined : mins! }, { onSuccess: () => setChanging(false) })}
        className="h-14 rounded-2xl bg-indigo text-base font-semibold text-white disabled:opacity-50">{reply.isPending ? 'Sending…' : 'Tell the clinic'}</button>
    </>
  )
}

// On the visit day the patient tells the clinic they are coming, late, or can't come. No location is sent.
const OnTheWayLive = () => {
  const { id } = useParams()
  const today = useMyDayVisits()
  const v = today.data?.find((x) => x.appointmentId === id)
  return (
    <Screen title="Today" back={`/visits/${id}`}>
      {today.isPending && <Loading label="Loading your visit" />}
      {today.isError && <ErrorCard title="We could not load your visit." body={today.error.message} />}
      {today.isSuccess && !v && (
        <p className="m-0 rounded-2xl bg-white px-4 py-3 text-sm text-muted">
          You can tell the clinic you are on the way on the day of your visit, until you check in. If you need help, call{' '}
          <a href={`tel:${HOSPITAL.supportLine.replace(/\s/g, '')}`} className="font-semibold text-indigo">{HOSPITAL.supportLine}</a>.
        </p>
      )}
      {v && (
        <>
          <section className="flex flex-col rounded-3xl bg-white p-4">
            <span className="text-[15px] font-semibold">Today <span className="font-mono">{hhmm(v.time)}</span> · {v.doctor}</span>
            <span className="text-[13px] text-muted">{v.department}</span>
          </section>
          <Ask key={v.updatedAt ?? 'new'} v={v} />
          <p className="m-0 text-center text-[13px] text-muted">Only what you choose to say is shared, never where you are. It is deleted after today.</p>
        </>
      )}
    </Screen>
  )
}

export default OnTheWayLive
