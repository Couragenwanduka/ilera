import { post, request } from '@/lib/api'
import type { MyPatient, PatientRecord, PatientSummary, RecordAllergy } from './types'

export const recordsApi = {
  searchPatients: (q: string) => request<PatientSummary[]>(`/patient-search?q=${encodeURIComponent(q)}`),
  mine: (q: string) => request<MyPatient[]>(`/records/mine${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  record: (id: string) => request<PatientRecord>(`/records/${id}`),
  addAllergy: ({ id, substance, reaction }: { id: string; substance: string; reaction: string }) =>
    post<RecordAllergy>(`/records/${id}/allergies`, { substance, reaction: reaction || null }),
}
