import type { PatientSummary } from '@/modules/records'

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

export type StockStatus = 'ORDER_NOW' | 'ORDER_SOON' | 'OK' | 'NO_RECENT_USE' | 'NOT_ENOUGH_HISTORY'

export type StockLine = {
  medicineId: string; name: string; strength: string; form: string; inStock: number; reorderLevel: number
  usedLast28Days: number; perDay: number | null; daysLeft: number | null; runsOutOn: string | null; status: StockStatus
}

export type StockForecast = { medicines: StockLine[]; basis: string }
