import { post, request } from '@/lib/api'
import type { Bill, Money, PayMethod, Prices, Receipt } from './types'

export const billingApi = {
  bill: (patientId: string) => request<Bill>(`/billing/patients/${patientId}`),
  payAtDesk: (patientId: string, chargeIds: string[], method: PayMethod) => post<Receipt>(`/billing/patients/${patientId}/desk-payments`, { chargeIds, method }),
  money: (period: 'today' | 'month') => request<Money>(`/billing/money?period=${period}`),
  prices: () => request<Prices>('/billing/prices'),
}
