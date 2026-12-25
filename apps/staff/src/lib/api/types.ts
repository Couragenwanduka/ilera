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

// ---- Lab -------------------------------------------------------------------------------

export type LabTest = { code: string; name: string; kind: 'BLOOD' | 'URINE' | 'IMAGING' | 'HEART' | 'OTHER'; items: Array<{ label: string; unit: string | null }> }
export type OrderStatus = 'ORDERED' | 'COLLECTED' | 'RESULTED' | 'SIGNED' | 'CANCELLED'
export type LabOrder = {
  id: string; reference: string; patient: PatientSummary; testCode: string; testName: string; kind: LabTest['kind']
  priority: 'ROUTINE' | 'URGENT'; status: OrderStatus; note: string | null; orderedBy: string; orderedAt: string; resultId: string | null
}
export type Flag = 'NORMAL' | 'HIGH' | 'LOW' | 'ABNORMAL' | 'CRITICAL'
export type LabValue = { label: string; value: string; unit: string | null; range: string | null; flag: Flag; history: Array<{ at: string; value: number }> }
export type ResultSummary = { id: string; order: LabOrder; reportedAt: string; worstFlag: Flag; signed: boolean }
export type LabResult = {
  id: string; order: LabOrder; summary: string | null; reportedAt: string; reportedBy: string | null; values: LabValue[]
  worstFlag: Flag; signedAt: string | null; signedBy: string | null; patientMessage: string | null
}
export type NewOrder = { patientId: string; visitId?: string; tests: string[]; priority: 'ROUTINE' | 'URGENT'; note?: string }

// ---- Pharmacy --------------------------------------------------------------------------

export type Medicine = { id: string; name: string; strength: string; form: string; shelf: string; inStock: number; reorderLevel: number; low: boolean }
export type RxStatus = 'NEW' | 'PREPARING' | 'READY' | 'COLLECTED' | 'CANCELLED'
export type RxItem = { medicine: string; form: string; shelf: string; directions: string; quantity: number }
export type Prescription = {
  id: string; reference: string; patient: PatientSummary; dateOfBirth: string | null; visitId: string | null
  prescribedBy: string; prescribedAt: string; status: RxStatus; items: RxItem[]
  preparedBy: string | null; preparingAt: string | null; checkedBy: string | null; readyAt: string | null
  handedBy: string | null; collectedAt: string | null
}
export type PharmacyQueue = { fresh: Prescription[]; preparing: Prescription[]; ready: Prescription[] }
export type NewPrescription = { patientId: string; visitId?: string; items: Array<{ medicineId: string; directions: string; quantity: number }> }
