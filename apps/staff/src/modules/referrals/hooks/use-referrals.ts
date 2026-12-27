import { useQuery } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import { referralsApi } from '../api'

const KEY = ['referrals']
export const useReferralBoard = () => useQuery({ queryKey: KEY, queryFn: referralsApi.board })
export const useDepartments = () => useQuery({ queryKey: ['departments'], queryFn: referralsApi.departments, staleTime: 5 * 60_000 })
export const useSendReferral = () => useInvalidating(KEY, referralsApi.send)
export const useAcceptReferral = () => useInvalidating(KEY, referralsApi.accept)
export const useDeclineReferral = () => useInvalidating(KEY, referralsApi.decline)
export const useBookReferral = () => useInvalidating(KEY, referralsApi.book)
export const useReferralLetter = () => useInvalidating(KEY, referralsApi.letter)
export const useCancelReferral = () => useInvalidating(KEY, referralsApi.cancel)
