import { post, request } from '@/lib/api'
import type { CheckKey, NewSurgery, Slot, Surgery, TheatreDay, Urgency } from './types'

export const theatreApi = {
  theatreDay: () => request<TheatreDay>('/theatres/day'),
  theatreSlots: (minutes: number, urgency: Urgency) => request<Slot[]>(`/theatres/slots?minutes=${minutes}&urgency=${urgency}`),
  bookSurgery: (s: NewSurgery) => post<Surgery>('/surgeries', s),
  tickCheck: (id: string, key: CheckKey, done: boolean) => post<Surgery>(`/surgeries/${id}/checks/${key}`, { done }),
  startSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/start`),
  finishSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/finish`),
  cancelSurgery: (id: string) => post<Surgery>(`/surgeries/${id}/cancel`),
}
