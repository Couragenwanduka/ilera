// Shapes returned by the Spring Boot API (apps/api, VisitViews and StaffLogin).
export type ApiRole = 'ROLE_DOCTOR' | 'ROLE_NURSE' | 'ROLE_PHARMACIST' | 'ROLE_CREW' | 'ROLE_ADMIN'

export type StaffLoginResponse = {
  token: string
  role: ApiRole
  staff: { id: string; firstName: string; lastName: string; role: ApiRole; staffNumber: string; unit: string }
}

export type Priority = 'ROUTINE' | 'SOON' | 'FIRST'
export type VisitStatus = 'NOT_ARRIVED' | 'WAITING' | 'READY' | 'WITH_DOCTOR' | 'DONE' | 'LEFT'

export type PatientSummary = {
  id: string
  name: string
  hospitalNumber: string
  age: number | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN'
  allergies: string[]
}

export type Reading = {
  systolic: number | null
  diastolic: number | null
  pulse: number | null
  temperature: number | null
  spo2: number | null
  respRate: number | null
  weightKg: number | null
  note: string | null
  sent: boolean
  recordedAt: string
  recordedBy: string | null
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
  spo2?: number; respRate?: number; weightKg?: number; note?: string; send: boolean
}

export type WalkIn = { name: string; phone?: string; reason?: string; priority: Priority }

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}
