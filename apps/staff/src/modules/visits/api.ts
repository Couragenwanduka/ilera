import { post, request } from '@/lib/api'
import type { DeskRow, DoctorDay, ForecastBooking, MissedForecast, NewReading, NoteDraft, QueueItem, VisitDetail, VisitNote, WalkIn, Coming } from './types'

export const visitsApi = {
  frontDesk: () => request<DeskRow[]>('/visits/front-desk'),
  checkIn: (appointmentId: string) => post<DeskRow>('/visits/check-in', { appointmentId }),
  markMissed: (appointmentId: string) => post<DeskRow>(`/visits/appointments/${appointmentId}/missed`),
  missedForecast: () => request<MissedForecast>('/forecasts/missed'),
  textReminder: (appointmentId: string) => post<ForecastBooking>(`/forecasts/missed/${appointmentId}/text`),
  walkIn: (w: WalkIn) => post<DeskRow>('/visits/walk-in', w),
  queue: () => request<QueueItem[]>('/visits/queue'),
  visit: (id: string) => request<VisitDetail>(`/visits/${id}`),
  recordVitals: (id: string, r: NewReading) => post<VisitDetail>(`/visits/${id}/vitals`, r),
  doctorToday: () => request<DoctorDay>('/visits/doctor/today'),
  startVisit: (id: string) => post<VisitDetail>(`/visits/${id}/start`),
  finishVisit: (id: string) => post<VisitDetail>(`/visits/${id}/finish`),
  note: (id: string) => request<VisitNote | undefined>(`/visits/${id}/note`).then((n) => n ?? null),
  saveNote: ({ id, ...d }: NoteDraft & { id: string }) => request<VisitNote>(`/visits/${id}/note`, { method: 'PUT', body: JSON.stringify(d) }),
  onTheWay: () => request<Coming[]>('/visits/on-the-way'),
}
