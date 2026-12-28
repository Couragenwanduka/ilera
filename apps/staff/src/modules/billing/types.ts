

export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR' | 'AMBULANCE'

export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK' | 'DEPOSIT'

export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string; discountKobo: number; discountReason: string | null }

export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }

export type Deposit = { reference: string; amountKobo: number; leftKobo: number; method: PayMethod; takenAt: string }
export type Refund = { reference: string; amountKobo: number; method: 'CASH' | 'TRANSFER_AT_DESK'; reason: string; givenBy: string | null; givenAt: string; from: string }
export type Bill = {
  patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean; onlineLive?: boolean
  depositLeftKobo: number; deposits: Deposit[]; refunds: Refund[]
}
export type NewRefund = { from: string; amountKobo: number; method: 'CASH' | 'TRANSFER_AT_DESK'; reason: string }
export type Review = { reference: string; receipt: string; patientId: string; patientName: string; hospitalNumber: string | null; amountKobo: number; refundedKobo: number; paidAt: string; items: string[] }

export type Receipt = { receipt: string; reference: string; patientName: string; hospitalNumber: string | null; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; lines: BillLine[] }

export type Money = {
  period: 'today' | 'month'; takenKobo: number; owedKobo: number; payments: number; needsReview: number
  depositsTakenKobo: number; depositsHeldKobo: number; refundedKobo: number; discountedKobo: number
  takenByKind: Partial<Record<ChargeKind, number>>; takenByMethod: Partial<Record<PayMethod, number>>; owedByKind: Partial<Record<ChargeKind, number>>
}

export type Prices = { bedNight: Record<string, number>; theatreHour: number; clinicVisit: number; lab: Record<string, number> }
