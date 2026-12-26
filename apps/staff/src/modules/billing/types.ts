

export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR'

export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK'

export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string }

export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }

export type Bill = { patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean }

export type Receipt = { receipt: string; reference: string; patientName: string; hospitalNumber: string | null; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; lines: BillLine[] }

export type Money = {
  period: 'today' | 'month'; takenKobo: number; owedKobo: number; payments: number; needsReview: number
  takenByKind: Partial<Record<ChargeKind, number>>; takenByMethod: Partial<Record<PayMethod, number>>; owedByKind: Partial<Record<ChargeKind, number>>
}

export type Prices = { bedNight: Record<string, number>; theatreHour: number; clinicVisit: number; lab: Record<string, number> }
