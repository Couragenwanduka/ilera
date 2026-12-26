import { request } from '@/lib/api'
import type { Bill, PaymentState, Receipt, Started } from './types'

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const billing = {
  bill: (patientId: string) => request<Bill>(`/billing/patients/${patientId}`),
  payOnline: (patientId: string, chargeIds: string[]) => post<Started>(`/billing/patients/${patientId}/online-payments`, { chargeIds }),
  check: (reference: string) => post<PaymentState>(`/billing/payments/${encodeURIComponent(reference)}/check`),
  receipt: (number: string) => request<Receipt>(`/billing/receipts/${encodeURIComponent(number)}`),
}
