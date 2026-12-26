import { Adire } from '@ilera/ui'
import type { Appointment } from '../../lib/api'
import { dayParts, daysFromNow, hhmm } from '../../lib/time'
import { drName } from './names'

const STATUS: Record<Appointment['status'], string> = {
  PENDING: 'Waiting for the clinic to confirm',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Done',
  MISSED: 'Missed',
}

// The indigo ticket used on home and on the confirmation screen.
const VisitCard = ({ visit, label = 'Next visit' }: { visit: Appointment; label?: string }) => {
  const day = dayParts(visit.appointmentDate)
  const initials = (visit.doctorName ?? 'Dr').replace(/^Dr\.?\s*/, '').split(' ').map((p) => p[0]).join('').slice(0, 2)
  return (
    <section className="relative overflow-hidden rounded-3xl bg-indigo text-white">
      <Adire color="#3846A8" opacity={0.6} />
      <svg aria-hidden="true" width="120" height="120" className="absolute -top-10 -right-10"><circle cx="60" cy="60" r="58" fill="#E0782F" /></svg>
      <div className="relative flex flex-col gap-1 px-5 pt-5 pb-4">
        <span className="text-[13px] text-soft">{label}</span>
        <span className="font-display text-[30px] leading-none font-bold">{day.long}</span>
        <span className="flex items-center gap-2">
          <span className="font-mono text-xl">{hhmm(visit.appointmentTime)}</span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">{daysFromNow(visit.appointmentDate)}</span>
        </span>
      </div>
      <div className="relative flex items-center gap-3 border-t border-white/15 px-5 py-3.5">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-peach text-[13px] font-bold text-amber-ink">{initials}</span>
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold">{drName(visit.doctorName)}</span>
          <span className="text-[13px] text-soft">{STATUS[visit.status]}</span>
        </span>
      </div>
    </section>
  )
}

export default VisitCard
