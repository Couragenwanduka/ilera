import { request } from '@/lib/api'
import type { NewRequest, NewTrip, PlannedTrip, Trip } from './types'

export const ambulance = {
  // 204 (nothing in the last day) comes back as undefined.
  mine: async () => (await request<Trip | undefined>('/ambulance/requests/mine')) ?? null,
  trips: (patientId: string) => request<PlannedTrip[]>(`/ambulance/trips/for/${patientId}`),
  book: (t: NewTrip) => request<PlannedTrip>('/ambulance/trips', { method: 'POST', body: JSON.stringify(t) }),
  cancelTrip: (id: string) => request<PlannedTrip>(`/ambulance/trips/${id}/cancel`, { method: 'POST' }),
  ask: (r: NewRequest) => request<Trip>('/ambulance/requests', { method: 'POST', body: JSON.stringify(r) }),
}
