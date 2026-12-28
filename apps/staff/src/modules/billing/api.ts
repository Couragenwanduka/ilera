import { post, request } from '@/lib/api'
import type { Bill, Money, NewRefund, PayMethod, Prices, Receipt, Review } from './types'

export const billingApi = {
  takeDeposit: (patientId: string, amountKobo: number, method: PayMethod) => post<Bill>(`/billing/patients/${patientId}/deposits`, { amountKobo, method }),
  payFromDeposit: (patientId: string, chargeIds: string[]) => post<Receipt>(`/billing/patients/${patientId}/deposit-payments`, { chargeIds }),
  discount: (chargeId: string, amountKobo: number, reason: string) => post<Bill>(`/billing/charges/${chargeId}/discount`, { amountKobo, reason }),
  refund: (patientId: string, r: NewRefund) => post<Bill>(`/billing/patients/${patientId}/refunds`, r),
  review: () => request<Review[]>('/billing/review'),
  reviewed: (reference: string) => post<Review[]>(`/billing/review/${reference}/done`),
  bill: (patientId: string) => request<Bill>(`/billing/patients/${patientId}`),
  payAtDesk: (patientId: string, chargeIds: string[], method: PayMethod) => post<Receipt>(`/billing/patients/${patientId}/desk-payments`, { chargeIds, method }),
  money: (period: 'today' | 'month') => request<Money>(`/billing/money?period=${period}`),
  prices: () => request<Prices>('/billing/prices'),
}
