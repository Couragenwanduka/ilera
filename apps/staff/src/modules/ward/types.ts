import type { PatientSummary } from '@/modules/records'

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
}

export type NewAdmission = { patientId: string; visitId?: string; wardId: string; reason: string; carePlan: string[]; expectedDischarge?: string }

export type BedDay = { date: string; inUse: number; free: number }

export type WardOutlook = {
  wardId: string; name: string; beds: number; inUse: number; waiting: number; days: BedDay[]
  fromDoctor: number; fromHistory: number; unknown: number; usualStayDays: number | null
}

export type BedForecast = { wards: WardOutlook[]; basis: string }
