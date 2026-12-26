import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Note, Option, PageHead, Panel, Title } from '@/components/ui'
import { btn, inputCls } from '@/components/styles'
import { PatientPicker, usePickedPatient } from '@/modules/records'
import { useBookSurgery, useTheatreSlots } from '../../hooks/use-theatre'
import type { Urgency } from '../../types'
import { lagosTime, lagosWeekday } from '@/lib/format'
import { kobo, usePrices } from '@/modules/billing'

const URG: Array<{ key: Urgency; label: string; sub: string }> = [
  { key: 'TODAY', label: 'Today', sub: 'Life at risk' }, { key: 'WEEK', label: 'This week', sub: 'Gets worse if it waits' }, { key: 'PLANNED', label: 'Planned', sub: 'Within a month' },
]
const LENGTHS = [30, 60, 90, 120, 180, 240]

// Book a theatre time that is really free. Real data.
const BookSurgeryLive = () => {
  const confirm = useConfirm()
  const [params] = useSearchParams()
  const { patient, setPatient, today } = usePickedPatient(params.get('for'))
  const [procedure, setProcedure] = useState('')
  const [minutes, setMinutes] = useState(90)
  const [urgency, setUrgency] = useState<Urgency>('WEEK')
  const [slot, setSlot] = useState(0)
  const slots = useTheatreSlots(minutes, urgency)
  const prices = usePrices()
  const book = useBookSurgery()
  const chosen = slots.data?.[slot]
  const first = patient?.name.split(' ')[0]

  if (book.isSuccess) {
    return (
      <Panel label="Booked" className="max-w-xl">
        <p aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-safe text-2xl text-[#1E6B43]">✓</p>
        <h1 className="font-display text-2xl font-bold">Booked</h1>
        <p className="text-[15px]">{book.data.procedure} for {book.data.patient.name}, {lagosWeekday(book.data.startsAt)} {lagosTime(book.data.startsAt)} in {book.data.theatre}. The six checks are on the theatre list.</p>
        <Link to="/theatre" className={btn.primary}>Open the theatre list</Link>
      </Panel>
    )
  }

  return (
    <>
      <PageHead kicker="Only free theatre times are shown" title="Book a surgery" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Patient">
            <Title>Patient</Title>
            <PatientPicker today={today} patient={patient} onPick={(p) => { setPatient(p); book.reset() }} />
          </Panel>
          <Panel label="Surgery">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Surgery
              <input className={inputCls} value={procedure} onChange={(e) => setProcedure(e.target.value)} placeholder="e.g. Hernia repair" maxLength={160} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">How long
              <select className={inputCls} value={minutes} onChange={(e) => { setMinutes(Number(e.target.value)); setSlot(0) }}>
                {LENGTHS.map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`}</option>)}
              </select>
            </label>
            <Title>How soon</Title>
            <div role="radiogroup" aria-label="How soon" className="grid gap-2 md:grid-cols-3">
              {URG.map((u) => <Option key={u.key} on={urgency === u.key} onClick={() => { setUrgency(u.key); setSlot(0) }} title={u.label} sub={u.sub} />)}
            </div>
          </Panel>
        </div>
        <Panel label="Time" className="self-start">
          <Title>Free times that fit</Title>
          {slots.isPending && <Loading label="Finding free times" />}
          {slots.isError && <ErrorCard title="We could not find free times." body={slots.error.message} />}
          {slots.data?.length === 0 && <Note tone="kola">No free time {urgency === 'TODAY' ? 'left today' : 'in that range'}. {urgency === 'TODAY' ? 'Call the theatre coordinator to move a planned case.' : 'Try another range.'}</Note>}
          <div role="radiogroup" aria-label="Time" className="flex flex-col gap-2">
            {slots.data?.map((x, i) => (
              <button key={x.theatreId + x.startsAt} type="button" role="radio" aria-checked={slot === i} onClick={() => setSlot(i)}
                className={`flex h-11 items-center justify-between rounded-xl px-3.5 text-sm ${slot === i ? 'bg-indigo font-semibold text-white' : 'border border-line bg-white text-ink'}`}>
                <span>{lagosWeekday(x.startsAt)} · <span className="font-mono">{lagosTime(x.startsAt)}</span></span><span className="opacity-80">{x.theatre}</span>
              </button>
            ))}
          </div>
          {prices.data && <p className="sub text-[13px]">Theatre time goes on {first ? `${first}'s` : 'the'} bill when booked: {kobo(prices.data.theatreHour * Math.ceil(minutes / 60))} ({Math.ceil(minutes / 60)} × {kobo(prices.data.theatreHour)} an hour). The bill never holds a surgery.</p>}
          {urgency === 'TODAY' && <Note tone="safe">Today means life at risk: the surgery goes ahead and the money is sorted after.</Note>}
          {book.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{book.error.message}</p>}
          <button type="button" className={btn.primary} disabled={!patient || !procedure.trim() || !chosen || book.isPending}
            onClick={async () => {
              if (!patient || !chosen) return
              if (await confirm({ title: 'Book this theatre time?', body: `${procedure.trim()} for ${patient.name}, ${lagosWeekday(chosen.startsAt)} ${lagosTime(chosen.startsAt)} in ${chosen.theatre}.`, yes: 'Book' })) {
                book.mutate({ patientId: patient.id, procedure: procedure.trim(), minutes, urgency, theatreId: chosen.theatreId, startsAt: chosen.startsAt }, { onError: () => { void slots.refetch() } })
              }
            }}>
            {book.isPending ? 'Booking…' : chosen ? `Book ${lagosWeekday(chosen.startsAt)} ${lagosTime(chosen.startsAt)}${first ? ` for ${first}` : ''}` : 'Choose a time'}
          </button>
        </Panel>
      </div>
    </>
  )
}

export default BookSurgeryLive
