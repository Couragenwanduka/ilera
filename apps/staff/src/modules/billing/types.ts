

export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR' | 'AMBULANCE'

export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK' | 'DEPOSIT'

export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string; discountKobo: number; discountReason: string | null; hmoKobo?: number }

export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }

export type Deposit = { reference: string; amountKobo: number; leftKobo: number; method: PayMethod; takenAt: string }
export type Refund = { reference: string; amountKobo: number; method: 'CASH' | 'TRANSFER_AT_DESK'; reason: string; givenBy: string | null; givenAt: string; from: string }
export type Bill = {
  patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean; onlineLive?: boolean
  depositLeftKobo: number; deposits: Deposit[]; refunds: Refund[]
  scheme?: Scheme | null; covered?: BillLine[]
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

/** The patient's HMO or NHIA scheme. */
export type Scheme = { hmoId: string; name: string; enroleeNumber: string }

/** A scheme and the share (0–100%) it pays for each kind of service, as the admin set it. */
export type Hmo = { id: string; name: string; active: boolean; cover: Partial<Record<ChargeKind, number>> }

export type ClaimLine = {
  chargeId: string; at: string; patientName: string; hospitalNumber: string | null; enroleeNumber: string
  kind: ChargeKind; description: string; fullKobo: number; hmoKobo: number; patientKobo: number; status: 'OPEN' | 'PAID' | 'COVERED'
}
export type Claims = { hmoId: string; hmo: string; month: string; totalKobo: number; lines: ClaimLine[] }
