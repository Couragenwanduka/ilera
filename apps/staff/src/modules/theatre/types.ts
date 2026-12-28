import type { PatientSummary } from '@/modules/records'

export type CheckKey = 'CONSENT' | 'FASTING' | 'BLOOD' | 'ALLERGY_BAND' | 'ANAESTHETIST' | 'SITE_MARKED'

export type Urgency = 'TODAY' | 'WEEK' | 'PLANNED'

export type SurgeryStatus = 'BOOKED' | 'IN_THEATRE' | 'DONE' | 'CANCELLED'

export type Surgery = {
  id: string; patient: PatientSummary; procedure: string; urgency: Urgency; theatreId: string; theatre: string
  startsAt: string; endsAt: string; surgeon: string; status: SurgeryStatus
  checks: Array<{ key: CheckKey; done: boolean; doneBy: string | null; doneAt: string | null }>
  startedAt: string | null; finishedAt: string | null
}

export type TheatreDay = { date: string; theatres: Array<{ id: string; name: string }>; surgeries: Surgery[] }

export type Slot = { theatreId: string; theatre: string; startsAt: string }

export type NewSurgery = { patientId: string; procedure: string; minutes: number; urgency: Urgency; theatreId: string; startsAt: string }

export type ConsentForm = {
  surgeryId: string; procedure: string; startsAt: string; theatre: string; surgeon: string | null
  whatHappens: string | null; why: string | null; risks: string | null; ifNo: string | null
  withNurse: string | null; nurseHereNow: boolean; signedAt: string | null; questions: ConsentQuestion[]
}
export type Explain = { whatHappens: string; why: string; risks: string; ifNo: string }

export type ConsentQuestion = { id: string; text: string; askedAt: string; answer: string | null; answeredBy: string | null; answeredAt: string | null }
