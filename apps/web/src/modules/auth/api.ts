import { request, type LoginResponse } from '@/lib/api'

export type SignUp = {
  firstName: string; lastName: string; email: string; password: string; phoneNumber: string; address: string; dateOfBirth: string
  gender: 'FEMALE' | 'MALE' | 'OTHER'; emergencyContactName: string; emergencyContactPhone: string; emergencyContactRelationship: string
  reminders: boolean
  /** Seen at the hospital before: the number and the one-time code the desk gave. */
  hospitalNumber?: string; appCode?: string
}

export const authApi = {
  signUp: (s: SignUp) => request<LoginResponse>('/auth/sign-up', { method: 'POST', body: JSON.stringify(s) }),
  askReset: (email: string) => request<void>('/auth/password-reset', { method: 'POST', body: JSON.stringify({ email }) }),
  reset: (token: string, password: string) => request<void>('/auth/password-reset/confirm', { method: 'POST', body: JSON.stringify({ token, password }) }),
}
