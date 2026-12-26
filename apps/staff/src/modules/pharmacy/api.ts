import { post, request } from '@/lib/api'
import type { Medicine, NewPrescription, PharmacyQueue, Prescription, StockForecast } from './types'

export const pharmacyApi = {
  stockForecast: () => request<StockForecast>('/forecasts/stock'),
  medicines: () => request<Medicine[]>('/medicines'),
  countMedicine: (id: string, inStock: number) => post<Medicine>(`/medicines/${id}/count`, { inStock }),
  prescribe: (rx: NewPrescription) => post<Prescription>('/prescriptions', rx),
  prescriptionsForVisit: (visitId: string) => request<Prescription[]>(`/prescriptions?visitId=${encodeURIComponent(visitId)}`),
  cancelPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/cancel`),
  pharmacyQueue: () => request<PharmacyQueue>('/pharmacy/queue'),
  findPrescription: (reference: string) => request<Prescription>(`/pharmacy/find?reference=${encodeURIComponent(reference)}`),
  startPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/start`),
  readyPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/ready`),
  collectPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/collect`),
}
