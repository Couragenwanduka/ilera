import { request } from '@/lib/api'
import type { Profile, ProfileChange } from './types'

export const meApi = {
  profile: () => request<Profile>('/me/profile'),
  change: (p: ProfileChange) => request<Profile>('/me/profile', { method: 'PUT', body: JSON.stringify(p) }),
}
