import { post, request } from '@/lib/api'
import type { Admission, BedForecast, NewAdmission, WardDetail, WardSummary } from './types'

export const wardApi = {
  bedForecast: () => request<BedForecast>('/forecasts/beds'),
  wards: () => request<WardSummary[]>('/wards'),
  ward: (id: string) => request<WardDetail>(`/wards/${id}`),
  cleanBed: (id: string) => post<unknown>(`/beds/${id}/clean`),
  requestBed: (a: NewAdmission) => post<Admission>('/admissions', a),
  waitingForBeds: () => request<Admission[]>('/admissions/waiting'),
  myAdmissions: () => request<Admission[]>('/admissions/mine'),
  admission: (id: string) => request<Admission>(`/admissions/${id}`),
  giveBed: (id: string, bedId: string) => post<Admission>(`/admissions/${id}/bed`, { bedId }),
  cancelAdmission: (id: string) => post<Admission>(`/admissions/${id}/cancel`),
  discharge: (id: string, summary: string) => post<Admission>(`/admissions/${id}/discharge`, { summary }),
}
