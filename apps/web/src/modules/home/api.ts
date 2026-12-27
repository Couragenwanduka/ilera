import { request } from '@/lib/api'
import type { Home } from './types'

export const homeApi = {
  home: () => request<Home>('/me/home'),
}
