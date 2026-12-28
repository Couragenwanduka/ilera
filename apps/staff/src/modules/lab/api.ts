import { post, request } from '@/lib/api'
import type { LabOrder, LabResult, LabTest, NewOrder, Report, ResultSummary } from './types'

export const labApi = {
  labTests: () => request<LabTest[]>('/lab/tests'),
  orders: () => request<LabOrder[]>('/orders'),
  placeOrder: (o: NewOrder) => post<LabOrder[]>('/orders', o),
  cancelOrder: (id: string) => post<LabOrder>(`/orders/${id}/cancel`),
  collect: (id: string) => post<LabOrder>(`/orders/${id}/collect`),
  report: ({ id, report }: { id: string; report: Report }) => post<LabResult>(`/orders/${id}/result`, report),
  resultsToReview: () => request<ResultSummary[]>('/results/to-review'),
  result: (id: string) => request<LabResult>(`/results/${id}`),
  signResult: (id: string, patientMessage: string) => post<LabResult>(`/results/${id}/sign`, { patientMessage }),
  criticalSeen: (id: string) => post<LabResult>(`/results/${id}/critical-seen`),
  correct: ({ id, reason, report }: { id: string; reason: string; report: Report }) => post<LabResult>(`/results/${id}/correct`, { reason, report }),
  sent: () => request<LabOrder[]>('/lab/sent'),
}
