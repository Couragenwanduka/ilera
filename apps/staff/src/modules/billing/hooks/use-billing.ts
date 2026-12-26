import { useQuery } from '@tanstack/react-query'
import type { PayMethod } from '../types'
import { useInvalidating } from '@/lib/api'
import { billingApi } from '../api'

const BILLING = ['billing'] as const

export const useBill = (patientId: string | null | undefined) =>
  useQuery({ queryKey: [...BILLING, 'bill', patientId], queryFn: () => billingApi.bill(patientId!), enabled: !!patientId })

export const useMoney = (period: 'today' | 'month') => useQuery({ queryKey: [...BILLING, 'money', period], queryFn: () => billingApi.money(period) })

export const usePrices = () => useQuery({ queryKey: [...BILLING, 'prices'], queryFn: billingApi.prices, staleTime: 10 * 60_000 })

export const usePayAtDesk = () =>
  useInvalidating(BILLING, ({ patientId, chargeIds, method }: { patientId: string; chargeIds: string[]; method: PayMethod }) => billingApi.payAtDesk(patientId, chargeIds, method))
