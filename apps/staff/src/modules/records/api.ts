import { request } from '@/lib/api'
import type { PatientSummary } from './types'

export const recordsApi = {
  searchPatients: (q: string) => request<PatientSummary[]>(`/patient-search?q=${encodeURIComponent(q)}`),
}
