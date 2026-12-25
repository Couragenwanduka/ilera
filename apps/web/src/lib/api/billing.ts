import { request } from './http'

// The bill, live only. Money is in kobo; show it with kobo() below.
export type ChargeKind = 'VISIT' | 'LAB' | 'MEDICINE' | 'BED_NIGHT' | 'THEATRE_HOUR'
export type PayMethod = 'CASH' | 'CARD_AT_DESK' | 'TRANSFER_AT_DESK' | 'PAYSTACK'
export type BillLine = { id: string; kind: ChargeKind; description: string; quantity: number; unitKobo: number; amountKobo: number; createdAt: string }
export type BillPaid = { receipt: string; reference: string; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; items: string[] }
export type Bill = { patientId: string; patientName: string; hospitalNumber: string | null; dueKobo: number; due: BillLine[]; paid: BillPaid[]; onlinePayment: boolean }
export type Started = { reference: string; payUrl: string; amountKobo: number }
export type PaymentState = { reference: string; status: 'PENDING' | 'SUCCESS' | 'FAILED'; receipt: string | null; amountKobo: number }
export type Receipt = { receipt: string; reference: string; patientName: string; hospitalNumber: string | null; amountKobo: number; method: PayMethod; channel: string | null; paidAt: string; lines: BillLine[] }

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const billing = {
  bill: (patientId: string) => request<Bill>(`/billing/patients/${patientId}`),
  payOnline: (patientId: string, chargeIds: string[]) => post<Started>(`/billing/patients/${patientId}/online-payments`, { chargeIds }),
  check: (reference: string) => post<PaymentState>(`/billing/payments/${encodeURIComponent(reference)}/check`),
  receipt: (number: string) => request<Receipt>(`/billing/receipts/${encodeURIComponent(number)}`),
}

export const METHOD: Record<PayMethod, string> = {
  CASH: 'Cash at the desk', CARD_AT_DESK: 'Card at the desk', TRANSFER_AT_DESK: 'Transfer at the desk', PAYSTACK: 'Paid online',
}
