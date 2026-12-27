import { post, request } from '@/lib/api'
import type { NewTimeOff, TimeOff, Week } from './types'

export const scheduleApi = {
  week: (day: string) => request<Week>(`/schedule/week?day=${day}`),
  addTimeOff: (t: NewTimeOff) => post<TimeOff>('/schedule/time-off', t),
  removeTimeOff: (id: string) => request<void>(`/schedule/time-off/${id}`, { method: 'DELETE' }),
}
