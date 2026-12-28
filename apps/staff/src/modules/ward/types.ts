import type { PatientSummary } from '@/modules/records'
import type { Consciousness, News2 } from '@/modules/visits'

export type WardSummary = { id: string; code: string; name: string; beds: number; occupied: number; cleaning: number; free: number; closed: number }

export type BedState = 'FREE' | 'OCCUPIED' | 'CLEANING' | 'CLOSED'

export type Stay = { admissionId: string; patient: PatientSummary; reason: string; carePlan: string[]; doctor: string; admittedAt: string; day: number }

export type BedView = { id: string; label: string; state: BedState; stay: Stay | null }

export type WardDetail = { ward: WardSummary; beds: BedView[] }

export type AdmissionStatus = 'REQUESTED' | 'ADMITTED' | 'DISCHARGED' | 'CANCELLED'

export type Admission = {
  id: string; patient: PatientSummary; wardId: string; ward: string; bed: string | null; status: AdmissionStatus
  reason: string; carePlan: string[]; requestedBy: string; requestedAt: string; bedGivenBy: string | null
  admittedAt: string | null; day: number; dischargedBy: string | null; dischargedAt: string | null
  dischargeSummary: string | null; freeBeds: Array<{ id: string; label: string }>
  /** What the doctor confirmed at discharge. Null for stays ended by a death, or before it was saved. */
  checklist: Checklist | null
  /** The doctor's expected day home (YYYY-MM-DD), if they gave one. */
  expectedDischarge: string | null
}

export type NewAdmission = { patientId: string; visitId?: string; wardId: string; reason: string; carePlan: string[]; expectedDischarge?: string }

export type BedDay = { date: string; inUse: number; free: number }

export type WardOutlook = {
  wardId: string; name: string; beds: number; inUse: number; waiting: number; days: BedDay[]
  fromDoctor: number; fromHistory: number; unknown: number; usualStayDays: number | null
}

export type BedForecast = { wards: WardOutlook[]; basis: string }

export type DoseStatus = 'GIVEN' | 'HELD' | 'REFUSED'
export type RoundDose = {
  orderId: string; medicine: string; dose: string; route: string; why: string | null; checkFirst: string | null; time: string; dueAt: string
  status: DoseStatus | null; reason: string | null; doneBy: string | null; doneAt: string | null
}
export type RoundPatient = { admissionId: string; bed: string | null; patient: PatientSummary; doses: RoundDose[] }
export type Round = { wardId: string; day: string; times: string[]; time: string | null; due: number; done: number; patients: RoundPatient[] }
export type NewDose = { time: string; status: DoseStatus; reason?: string; bandChecked: boolean }

export type HandoverPatient = {
  admissionId: string; bed: string | null; patient: PatientSummary; about: string | null; changed: string | null; watch: string | null
  writtenBy: string | null; writtenAt: string | null; lastNews2: number | null; lastObsAt: string | null
  /** How often obs are due, as the doctor or nurse chose, and when the next set is due. Null when not set. */
  obsEveryHours: number | null; obsEverySetBy: string | null; obsDueAt: string | null
}
export type HandoverNote = { about: string; changed: string; watch: string }
export type WardTask = {
  id: string; wardId: string | null; patientId: string | null; patient: string | null; what: string; dueAt: string | null
  createdBy: string | null; createdAt: string; doneBy: string | null; doneAt: string | null
}
export type NewTask = { what: string; wardId?: string; patientId?: string; dueAt?: string }
export type Shift = {
  waitingForVitals: number; longestWaitMinutes: number | null
  withDoctor: Array<{ visitId: string; patient: string; doctor: string; since: string }>
  wards: Array<{ wardId: string; name: string; beds: number; inUse: number }>
  nextRound: string | null; dosesInNextRound: number; openTasks: number; nextTasks: WardTask[]
}

/** One set of ward obs, scored with NEWS2 by the API. */
export type Obs = {
  id: string; at: string; systolic: number | null; diastolic: number | null; pulse: number | null; temperature: number | null
  spo2: number | null; respRate: number | null; onOxygen: boolean | null; consciousness: Consciousness | null
  weightKg: number | null; note: string | null; recordedBy: string | null; news2: News2
}

/** The obs frequencies a doctor or nurse can choose, in hours. */
export const OBS_EVERY = [1, 2, 4, 6, 8, 12, 24] as const

export type Checklist = { meds: 'AT_PHARMACY' | 'NONE'; followUp: 'BOOKED' | 'NOT_NEEDED'; home: 'FAMILY' | 'TRANSPORT' | 'OWN_WAY' }

export type MedOrder = {
  id: string; admissionId: string; medicineId: string; medicine: string; dose: string; route: string; times: string[]; why: string | null
  checkFirst: string | null; orderedBy: string; orderedAt: string; stoppedBy: string | null; stoppedAt: string | null
  prn: boolean; prnEveryHours: number | null; prnMaxADay: number | null; unitsPerDose: number
}
export type NewMedOrder = {
  medicineId: string; dose: string; route: string; times: string[]; why: string; checkFirst: string
  prn: boolean; prnEveryHours: number | null; prnMaxADay: number | null; unitsPerDose: number
}
export type PrnLine = {
  orderId: string; admissionId: string; bed: string | null; patient: PatientSummary; medicine: string; dose: string; route: string
  why: string | null; checkFirst: string | null; everyHours: number; maxADay: number; givenLast24h: number
  lastGivenAt: string | null; lastGivenBy: string | null; lastReason: string | null; nextFrom: string | null
}
export type CupboardLine = { medicineId: string; medicine: string; onHand: number; givenLast7Days: number; countedBy: string | null; countedAt: string | null; needsCount: boolean }
export type CupboardMove = { reason: 'ISSUED' | 'GIVEN' | 'COUNTED'; change: number; note: string | null; by: string | null; at: string }
