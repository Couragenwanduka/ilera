import { useQuery } from '@tanstack/react-query'
import type { NewRefund, PayMethod } from '../types'
import { useInvalidating } from '@/lib/api'
import { billingApi } from '../api'

const BILLING = ['billing'] as const

export const useBill = (patientId: string | null | undefined) =>
  useQuery({ queryKey: [...BILLING, 'bill', patientId], queryFn: () => billingApi.bill(patientId!), enabled: !!patientId })

export const useMoney = (period: 'today' | 'month') => useQuery({ queryKey: [...BILLING, 'money', period], queryFn: () => billingApi.money(period) })

export const usePrices = () => useQuery({ queryKey: [...BILLING, 'prices'], queryFn: billingApi.prices, staleTime: 10 * 60_000 })

export const usePayAtDesk = () =>
  useInvalidating(BILLING, ({ patientId, chargeIds, method }: { patientId: string; chargeIds: string[]; method: PayMethod }) => billingApi.payAtDesk(patientId, chargeIds, method))

export const useTakeDeposit = () =>
  useInvalidating(BILLING, ({ patientId, amountKobo, method }: { patientId: string; amountKobo: number; method: PayMethod }) => billingApi.takeDeposit(patientId, amountKobo, method))

export const usePayFromDeposit = () =>
  useInvalidating(BILLING, ({ patientId, chargeIds }: { patientId: string; chargeIds: string[] }) => billingApi.payFromDeposit(patientId, chargeIds))

export const useDiscount = () =>
  useInvalidating(BILLING, ({ chargeId, amountKobo, reason }: { chargeId: string; amountKobo: number; reason: string }) => billingApi.discount(chargeId, amountKobo, reason))

export const useRefund = () => useInvalidating(BILLING, ({ patientId, ...r }: NewRefund & { patientId: string }) => billingApi.refund(patientId, r))

export const useReview = () => useQuery({ queryKey: [...BILLING, 'review'], queryFn: billingApi.review })

export const useReviewed = () => useInvalidating(BILLING, billingApi.reviewed)

export const useHmos = () => useQuery({ queryKey: [...BILLING, 'hmos'], queryFn: billingApi.hmos })

export const useSaveHmo = () => useInvalidating(BILLING, billingApi.saveHmo)

export const useSetScheme = () =>
  useInvalidating(BILLING, ({ patientId, hmoId, enroleeNumber }: { patientId: string; hmoId: string; enroleeNumber: string }) => billingApi.setScheme(patientId, hmoId, enroleeNumber))

export const useClearScheme = () => useInvalidating(BILLING, billingApi.clearScheme)

export const useClaims = (hmoId: string, month: string) =>
  useQuery({ queryKey: [...BILLING, 'claims', hmoId, month], queryFn: () => billingApi.claims(hmoId, month), enabled: !!hmoId && /^\d{4}-\d{2}$/.test(month) })
