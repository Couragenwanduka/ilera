import type { PatientSummary } from '@/modules/records'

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

/** One line of a result as the lab writes it. The scientist sets the range and the flag. */
export type ReportLine = { label: string; value: string; unit: string | null; range: string | null; flag: Flag }

export type Report = { summary: string | null; values: ReportLine[] }

export type NewOrder = { patientId: string; visitId?: string; tests: string[]; priority: 'ROUTINE' | 'URGENT'; note?: string }
