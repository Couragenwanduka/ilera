import { post, request } from '@/lib/api'
import type { AppCode, AppCodeStatus, MyPatient, PatientRecord, PatientSummary, RecordAllergy } from './types'

export const recordsApi = {
  searchPatients: (q: string) => request<PatientSummary[]>(`/patient-search?q=${encodeURIComponent(q)}`),
  mine: (q: string) => request<MyPatient[]>(`/records/mine${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  record: (id: string) => request<PatientRecord>(`/records/${id}`),
  phone: ({ id, who }: { id: string; who: 'PATIENT' | 'KIN' }) =>
    request<{ name: string | null; relationship: string | null; phone: string }>(`/visits/patients/${id}/phone?who=${who}`),
  addAllergy: ({ id, substance, reaction }: { id: string; substance: string; reaction: string }) =>
    post<RecordAllergy>(`/records/${id}/allergies`, { substance, reaction: reaction || null }),
  appCode: (id: string) => request<AppCodeStatus>(`/visits/patients/${id}/app-code`),
  giveAppCode: (id: string) => post<AppCode>(`/visits/patients/${id}/app-code`),
}
