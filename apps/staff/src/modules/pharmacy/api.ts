import { post, request } from '@/lib/api'
import type {
  Medicine, NewPrescription, PharmacyQueue, Prescription, StockForecast,
  Batch, Expiry, NewRestock, RestockBoard, RestockRequest, RestockSuggestion, Safety, WriteOffReason,
} from './types'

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
  restock: () => request<RestockBoard>('/restock'),
  restockSuggestions: () => request<RestockSuggestion[]>('/restock/suggestions'),
  askRestock: (r: NewRestock) => post<RestockRequest>('/restock', r),
  cancelRestock: (id: string) => post<RestockRequest>(`/restock/${id}/cancel`),
  approveRestock: ({ id, ...a }: { id: string; lines: Array<{ lineId: string; quantity: number }>; note?: string }) => post<RestockRequest>(`/restock/${id}/approve`, a),
  sendBackRestock: ({ id, note }: { id: string; note: string }) => post<RestockRequest>(`/restock/${id}/send-back`, { note }),
  receiveRestock: ({ id, lines }: { id: string; lines: Array<{ lineId: string; quantity: number; batchNo?: string; expiresOn?: string }> }) => post<RestockRequest>(`/restock/${id}/receive`, { lines }),
  expiry: (days: number) => request<Expiry>(`/pharmacy/expiry?days=${days}`),
  writeOff: ({ id, ...w }: { id: string; quantity: number; reason: WriteOffReason; note?: string }) => post<Batch>(`/pharmacy/batches/${id}/write-off`, w),
  safety: () => request<Safety>('/pharmacy/safety'),
}
