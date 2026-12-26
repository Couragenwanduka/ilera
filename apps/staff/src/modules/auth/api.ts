import { post } from '@/lib/api'
import type { StaffLoginResponse } from './types'

export const authApi = {
  staffLogin: (staffNumber: string, pin: string) => post<StaffLoginResponse>('/auth/staff-login', { staffNumber, pin }),
}
