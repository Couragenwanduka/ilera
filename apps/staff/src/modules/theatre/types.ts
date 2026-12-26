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
