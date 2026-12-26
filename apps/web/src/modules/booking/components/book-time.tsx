import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Adire, Button, useConfirm } from '@ilera/ui'
import Screen from '../../components/Screen'
import { ErrorCard, Loading } from '@ilera/ui'
import { dayParts, hhmm, nextWeekdays, slotsBetween } from '../../lib/time'
import { useSession } from '../auth/session'
import { useBook, useBookedSlots, useDepartments, useDoctors } from './queries'

const BookTimePage = () => {
  const confirm = useConfirm()
  const { departmentId } = useParams()
  const navigate = useNavigate()
  const me = useSession()!.me
  const departments = useDepartments()
  const doctors = useDoctors()
  const department = departments.data?.find((d) => d.id === departmentId)
  const inDept = useMemo(
    () => (doctors.data ?? []).filter((d) => d.department === department?.name && d.isAvailable !== false),
    [doctors.data, department?.name],
  )

  const [doctorId, setDoctorId] = useState<string>()
  const doctor = inDept.find((d) => d.id === doctorId) ?? inDept[0]
  const days = useMemo(() => nextWeekdays(5), [])
  const [day, setDay] = useState(days[0])
  const [time, setTime] = useState<string>()
  const [reason, setReason] = useState('')
  const [reasonTouched, setReasonTouched] = useState(false)

  const booked = useBookedSlots(doctor?.id, days[0], days[days.length - 1])
  const book = useBook()

  const taken = new Set((booked.data ?? [])
    .filter((s) => s.date === day)
    .map((s) => hhmm(s.time)))
  const slots = doctor ? slotsBetween(hhmm(doctor.startTime), hhmm(doctor.endTime)) : []
  const groups = [
    { label: 'Morning', slots: slots.filter((s) => s < '12:00') },
    { label: 'Afternoon', slots: slots.filter((s) => s >= '12:00') },
  ].filter((g) => g.slots.length)

  const timeOk = !!time && !taken.has(time)
  const reasonOk = reason.trim().length >= 3
  const canBook = !!doctor && timeOk && reasonOk

  const submit = () => {
    if (!doctor || !time) return
    book.mutate(
      { patientId: me.id, doctorId: doctor.id, appointmentDate: day, appointmentTime: `${time}:00`, reason: reason.trim() },
      { onSuccess: (a) => navigate(`/visits/${a.id}?new=1`, { replace: true }) },
    )
  }

  const loading = departments.isPending || doctors.isPending
  const failed = departments.error ?? doctors.error

  return (
    <Screen
      title={department?.name ?? 'Pick a time'}
      back="/book"
      footer={doctor && (
        <Button className="w-full" onClick={async () => { if (await confirm({ title: 'Book this visit?', body: 'You get an SMS to confirm. You can cancel any time.', yes: 'Book' })) { submit() } }} busy={book.isPending} disabled={!canBook}>
          {timeOk ? `Book ${dayParts(day).long} at ${time}` : 'Pick a time'}
        </Button>
      )}
    >
      {loading && <Loading />}
      {failed && <ErrorCard title="We could not load the doctors." body={failed.message} />}
      {!loading && !failed && !department && <ErrorCard title="That department is not on the list." body="Go back and pick another." />}
      {!loading && department && inDept.length === 0 && (
        <ErrorCard title="No doctor is taking bookings here right now." body="Try General doctor, or call the hospital." />
      )}

      {doctor && (
        <>
          <section aria-live="polite" className="relative overflow-hidden rounded-3xl bg-indigo p-5 text-white">
            <Adire color="#3846A8" opacity={0.6} />
            <p className="relative m-0 flex items-center gap-2.5 text-sm font-semibold">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-xs font-bold">{doctor.firstName[0]}{doctor.lastName[0]}</span>
              Dr {doctor.lastName} · {department?.name}
            </p>
            <p className="relative mt-3 mb-0 font-display text-[40px] leading-none font-bold">{timeOk ? time : '--:--'}</p>
            <p className="relative m-0 mt-1 text-soft">{dayParts(day).long}</p>
          </section>
          <section aria-label="Doctor" className="flex flex-col gap-2">
            <div role="radiogroup" aria-label="Choose a doctor" className="flex gap-2 overflow-x-auto">
              {inDept.map((d) => {
                const on = d.id === doctor.id
                return (
                  <button key={d.id} type="button" role="radio" aria-checked={on} onClick={() => { setDoctorId(d.id); setTime(undefined) }}
                    className={`flex flex-none items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left ${on ? 'bg-indigo text-white' : 'bg-white text-ink'}`}>
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${on ? 'bg-white/20' : 'bg-mist text-indigo'}`}>{d.firstName[0]}{d.lastName[0]}</span>
                    <span className="flex flex-col leading-tight">
                      <span className="text-sm font-semibold">Dr {d.firstName} {d.lastName}</span>
                      <span className={`text-xs ${on ? 'text-soft' : 'text-muted'}`}>{hhmm(d.startTime)}–{hhmm(d.endTime)}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <div role="radiogroup" aria-label="Day" className="grid grid-cols-5 gap-2">
            {days.map((d) => {
              const p = dayParts(d)
              const on = d === day
              return (
                <button key={d} type="button" role="radio" aria-checked={on} aria-label={p.long} onClick={() => { setDay(d); setTime(undefined) }}
                  className={`flex h-14 flex-col items-center justify-center rounded-2xl ${on ? 'bg-indigo text-white' : 'bg-white text-ink'}`}>
                  <span className="text-xs">{p.dow}</span>
                  <span className="font-display text-lg font-bold leading-none">{p.num}</span>
                </button>
              )
            })}
          </div>

          {booked.isPending && <Loading label="Checking free times" />}
          {booked.isError && <ErrorCard title="We could not check free times." body={booked.error.message} />}
          {booked.isSuccess && groups.map((g) => (
            <fieldset key={g.label} className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="mb-2 p-0 text-[13px] font-semibold text-muted">{g.label}</legend>
              <div className="grid grid-cols-3 gap-2">
                {g.slots.map((s) => {
                  const isTaken = taken.has(s)
                  const on = s === time && !isTaken
                  return (
                    <button key={s} type="button" disabled={isTaken} aria-pressed={on} aria-label={isTaken ? `${s}, taken` : s} onClick={() => setTime(s)}
                      className={`h-12 rounded-2xl font-mono text-base ${isTaken ? 'border-[1.5px] border-dashed border-line bg-transparent text-muted line-through'
                        : on ? 'border-2 border-kola bg-peach font-medium' : 'bg-white'}`}>
                      {s}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          ))}

          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            What is the visit for?
            <input value={reason} onChange={(e) => setReason(e.target.value)} onBlur={() => setReasonTouched(true)}
              placeholder="e.g. blood pressure check" maxLength={200} aria-invalid={reasonTouched && !reasonOk}
              className="h-[52px] rounded-2xl border-[1.5px] border-line bg-white px-4 text-base font-normal outline-none focus:border-indigo" />
            {reasonTouched && !reasonOk && <span className="text-[13px] font-normal text-alarm">Add a few words so the doctor can get ready.</span>}
          </label>

          {book.isError && (
            <ErrorCard title="The visit was not booked." body={book.error.message} safe="Nothing was charged. Your choices are kept." />
          )}
        </>
      )}
    </Screen>
  )
}

export default BookTimePage
