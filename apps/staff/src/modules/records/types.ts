

export type PatientSummary = {
  id: string
  name: string
  hospitalNumber: string
  age: number | null
  gender: 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN'
  allergies: string[]
}

export type MyPatient = { patient: PatientSummary; lastSeen: string | null; nextDate: string | null; nextTime: string | null; onWard: string | null }
export type RecordAllergy = { id: string; substance: string; reaction: string | null; recordedAt: string; recordedBy: string | null }
export type RecordVitals = {
  at: string; systolic: number | null; diastolic: number | null; pulse: number | null; temperature: number | null
  spo2: number | null; respRate: number | null; weightKg: number | null; news2: number | null
}
export type RecordVisit = { id: string; arrivedAt: string; doctor: string | null; department: string | null; reason: string | null; status: string; diagnosis: string | null; notes: string | null }
export type RecordMedicine = { name: string; strength: string | null; form: string | null; directions: string; quantity: number; prescribedAt: string; prescribedBy: string | null; status: string; reference: string }
export type RecordResult = { orderId: string; resultId: string | null; reference: string; test: string; status: string; orderedAt: string; reportedAt: string | null; signedAt: string | null }
export type RecordStay = { id: string; ward: string | null; bed: string | null; status: string; reason: string | null; requestedAt: string; admittedAt: string | null; dischargedAt: string | null }
export type PatientRecord = {
  patient: PatientSummary; dateOfBirth: string | null; patientSince: string | null; allergies: RecordAllergy[]; vitals: RecordVitals[]
  visits: RecordVisit[]; medicines: RecordMedicine[]; results: RecordResult[]; stays: RecordStay[]
  nextOfKin: { name: string; relationship: string | null; phoneEnd: string | null } | null
  callNotes: Array<{ at: string; by: string | null; with: string | null; body: string }>
}

export type AppCodeStatus = { hasAccount: boolean; codeExpiresAt: string | null }
export type AppCode = { code: string; expiresAt: string }
