import { request } from '@/lib/api'
import type { NewRequest, Trip } from './types'

export const ambulance = {
  // 204 (nothing in the last day) comes back as undefined.
  mine: async () => (await request<Trip | undefined>('/ambulance/requests/mine')) ?? null,
  ask: (r: NewRequest) => request<Trip>('/ambulance/requests', { method: 'POST', body: JSON.stringify(r) }),
}
