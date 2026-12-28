import type { PatientSummary } from '@/modules/records'

export type Priority = 'ROUTINE' | 'SOON' | 'FIRST'

export type VisitStatus = 'NOT_ARRIVED' | 'MISSED' | 'WAITING' | 'READY' | 'WITH_DOCTOR' | 'DONE' | 'LEFT'

export type Consciousness = 'ALERT' | 'NEW_CONFUSION' | 'VOICE' | 'PAIN' | 'UNRESPONSIVE'

export type News2Band = 'LOW' | 'LOW_MEDIUM' | 'MEDIUM' | 'HIGH'

/** The NEWS2 early-warning score, worked out by the API. score is null when it does not apply (see notFor). */
export type News2 = {
  score: number | null
  band: News2Band | null
  complete: boolean
  missing: string[]
  red: string[]
  response: string | null
  notFor: string | null
  rule: string
}

export type Reading = {
  systolic: number | null
  diastolic: number | null
  pulse: number | null
  temperature: number | null
  spo2: number | null
  respRate: number | null
  onOxygen: boolean | null
  consciousness: Consciousness | null
  weightKg: number | null
  note: string | null
  sent: boolean
  recordedAt: string
  recordedBy: string | null
  news2: News2
  previousScore: number | null
}

export type DeskRow = {
  appointmentId: string | null
  visitId: string | null
  time: string | null
  patient: PatientSummary
  doctorName: string | null
  kind: 'BOOKED' | 'WALK_IN'
  priority: Priority
  status: VisitStatus
  arrivedAt: string | null
  reason: string | null
  news2: News2 | null
}

export type QueueItem = {
  visitId: string
  patient: PatientSummary
  doctorName: string | null
  appointmentTime: string | null
  reason: string | null
  priority: Priority
  status: VisitStatus
  arrivedAt: string
  hasVitals: boolean
  news2: News2 | null
}

export type VisitDetail = {
  id: string
  patient: PatientSummary
  doctorName: string | null
  appointmentTime: string | null
  reason: string | null
  kind: 'BOOKED' | 'WALK_IN'
  priority: Priority
  status: VisitStatus
  arrivedAt: string
  seenAt: string | null
  vitals: Reading | null
}

export type DoctorDay = { doctorName: string; withYou: VisitDetail | null; upNext: DeskRow[]; visitsLeft: number }

export type NewReading = {
  systolic?: number; diastolic?: number; pulse?: number; temperature?: number
  spo2?: number; respRate?: number; onOxygen?: boolean; consciousness?: Consciousness
  weightKg?: number; note?: string; send: boolean
}

export type WalkIn = { name: string; phone?: string; reason?: string; priority: Priority }

export type ForecastBooking = {
  appointmentId: string; date: string; time: string; patientId: string; patient: string; hospitalNumber: string
  doctor: string; missedBefore: number; keptBefore: number; chance: number | null; remind: boolean
  /** Said yes to text reminders, and what happened to this visit's text (null: none tried). */
  textOk: boolean; text: 'SENT' | 'FAILED' | 'OFF' | 'NO_NUMBER' | null
}

export type MissedForecast = { bookings: ForecastBooking[]; usualRate: number | null; bookingsInHistory: number; basis: string }

export type FollowUp = 'NONE' | 'WEEKS_2' | 'WEEKS_4' | 'MONTHS_3'
export type VisitNote = {
  visitId: string; notes: string | null; diagnosis: string | null; plainWords: string | null; followUp: FollowUp | null
  writtenBy: string | null; savedAt: string | null; locked: boolean
}
export type NoteDraft = { notes: string; diagnosis: string; plainWords: string; followUp: FollowUp }

export type DayReply = 'ON_WAY' | 'LATE' | 'CANT'
export type Coming = {
  appointmentId: string; time: string; patientId: string; patient: string; hospitalNumber: string; doctor: string; department: string; reply: DayReply | null
  minutesAway: number | null; updatedAt: string | null; expectedAt: string | null; lateBy: number | null; arrived: boolean
}
