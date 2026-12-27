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

export type RestockStatus = 'ASKED' | 'APPROVED' | 'SENT_BACK' | 'RECEIVED' | 'CANCELLED'
export type RestockLine = {
  id: string; medicineId: string; medicine: string; inStock: number; daysLeft: number | null; askedQty: number
  approvedQty: number | null; receivedQty: number | null; unitCostKobo: number | null; batchId: string | null
}
export type RestockRequest = {
  id: string; reference: string; status: RestockStatus; note: string | null; askedBy: string; askedAt: string
  decidedBy: string | null; decidedAt: string | null; decisionNote: string | null; receivedBy: string | null; receivedAt: string | null
  lines: RestockLine[]; totalKobo: number | null
}
export type RestockBoard = { open: RestockRequest[]; recent: RestockRequest[]; receivedThisMonthKobo: number }
export type RestockSuggestion = { medicineId: string; medicine: string; inStock: number; reorderLevel: number; perDay: number | null; daysLeft: number | null; status: string; suggestedQty: number }
export type NewRestock = { lines: Array<{ medicineId: string; quantity: number; unitCostKobo?: number | null }>; note?: string }
export type Batch = {
  id: string; medicineId: string; medicine: string; shelf: string | null; batchNo: string; expiresOn: string; received: number; left: number
  daysLeft: number; expired: boolean; receivedAt: string
}
export type Expiry = { days: number; toWatch: number; expired: number; unitsExpired: number; batches: Batch[] }
export type WriteOffReason = 'EXPIRED' | 'DAMAGED' | 'SENT_BACK'
export type SafetyHold = {
  id: string; patientId: string; patient: string; hospitalNumber: string; medicine: string; reason: string; doctor: string
  heldAt: string; nextReference: string | null; nextAt: string | null
}
export type Safety = { prescribedToday: number; heldToday: number; holds: SafetyHold[]; basis: string }
