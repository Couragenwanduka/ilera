// The bill, live only. Money is in kobo; show it with kobo() below.
export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR' | 'AMBULANCE'
export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK'
export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string
  /** What the patient's HMO or NHIA scheme pays of this line. */
  hmoKobo?: number }
export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }
export type Bill = { patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean
  /** False while Paystack is in test mode: no real money is taken. */
  onlineLive?: boolean
  scheme?: { hmoId: string; name: string; enroleeNumber: string } | null
  /** Lines the scheme pays in full. */
  covered?: BillLine[] }
export type Started = { reference: string; payUrl: string; amountKobo: number }
export type PaymentState = { reference: string; status: 'PENDING' | 'SUCCESS' | 'FAILED'; receipt: string | null; amountKobo: number }
export type Receipt = { receipt: string; reference: string; patientName: string; hospitalNumber: string | null; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; lines: BillLine[] }
