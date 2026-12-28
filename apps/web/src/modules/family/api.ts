import { request } from '@/lib/api'
import type { Trip } from '@/modules/ambulance'
import type { Access, Family, NewLink, Stay } from './types'

const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })

export const familyApi = {
  family: () => request<Family>('/me/family'),
  ask: (l: NewLink) => send<Family>('POST', '/me/family', l),
  answer: (id: string, yes: boolean) => send<Family>('POST', `/me/family/${id}/${yes ? 'yes' : 'no'}`),
  end: (id: string) => send<Family>('DELETE', `/me/family/${id}`),
  setAccess: (id: string, a: Access) => send<Family>('PUT', `/me/family/${id}/access`, a),
  stay: (memberId: string) => request<Stay>(`/me/family/${memberId}/stay`),
  // 204 (no trip in the last day) comes back as undefined.
  ambulance: async (memberId: string) => (await request<Trip | undefined>(`/me/family/${memberId}/ambulance`)) ?? null,
}
