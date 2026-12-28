import { post, request } from '@/lib/api'
import type {
  Admission, BedForecast, Checklist, HandoverNote, HandoverPatient, NewAdmission, NewDose, NewTask, Obs, Round, Shift, WardDetail, WardSummary, WardTask,
} from './types'
import type { NewReading } from '@/modules/visits'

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
  discharge: (id: string, summary: string, checklist: Checklist) => post<Admission>(`/admissions/${id}/discharge`, { summary, checklist }),
  round: (wardId: string, time: string | null) => request<Round>(`/wards/${wardId}/round${time ? `?time=${time}` : ''}`),
  recordDose: ({ orderId, ...d }: NewDose & { orderId: string }) => post<unknown>(`/ward-meds/${orderId}/doses`, d),
  handover: (wardId: string) => request<HandoverPatient[]>(`/wards/${wardId}/handover`),
  writeHandover: ({ admissionId, ...n }: HandoverNote & { admissionId: string }) =>
    request<HandoverPatient>(`/admissions/${admissionId}/handover`, { method: 'PUT', body: JSON.stringify(n) }),
  tasks: (wardId: string | null) => request<WardTask[]>(`/tasks${wardId ? `?wardId=${wardId}` : ''}`),
  addTask: (t: NewTask) => post<WardTask>('/tasks', t),
  taskDone: (id: string) => post<WardTask>(`/tasks/${id}/done`),
  taskReopen: (id: string) => post<WardTask>(`/tasks/${id}/reopen`),
  shift: () => request<Shift>('/nurse/shift'),
  obs: (admissionId: string) => request<Obs[]>(`/admissions/${admissionId}/obs`),
  setObsEvery: ({ admissionId, everyHours }: { admissionId: string; everyHours: number | null }) =>
    request<void>(`/admissions/${admissionId}/obs-every`, { method: 'PUT', body: JSON.stringify({ everyHours }) }),
  recordObs: ({ admissionId, reading }: { admissionId: string; reading: NewReading }) => post<Obs>(`/admissions/${admissionId}/obs`, reading),
}
