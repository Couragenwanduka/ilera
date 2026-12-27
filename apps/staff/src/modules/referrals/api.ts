import { post, request } from '@/lib/api'
import type { Department, NewReferral, Referral, ReferralBoard } from './types'

export const referralsApi = {
  board: () => request<ReferralBoard>('/referrals'),
  departments: () => request<Department[]>('/department'),
  send: (r: NewReferral) => post<Referral>('/referrals', r),
  accept: (id: string) => post<Referral>(`/referrals/${id}/accept`),
  decline: ({ id, reason }: { id: string; reason: string }) => post<Referral>(`/referrals/${id}/decline`, { reason }),
  book: ({ id, date, time }: { id: string; date: string; time: string }) => post<Referral>(`/referrals/${id}/book`, { date, time }),
  letter: ({ id, text }: { id: string; text: string }) => post<Referral>(`/referrals/${id}/letter`, { text }),
  cancel: (id: string) => post<Referral>(`/referrals/${id}/cancel`),
}
