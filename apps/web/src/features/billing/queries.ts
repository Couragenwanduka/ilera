import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { billing } from '../../lib/api/billing'

export const useBill = (patientId: string | undefined) =>
  useQuery({ queryKey: ['bill', patientId], queryFn: () => billing.bill(patientId!), enabled: !!patientId })

export const useReceipt = (number: string | undefined) =>
  useQuery({ queryKey: ['receipt', number], queryFn: () => billing.receipt(number!), enabled: !!number })

/** Asks the hospital how a Paystack payment went, every few seconds while the bank is still deciding. */
export const usePaymentCheck = (reference: string | null) => {
  const qc = useQueryClient()
  return useQuery({
    queryKey: ['payment', reference],
    queryFn: async () => {
      const s = await billing.check(reference!)
      if (s.status !== 'PENDING') void qc.invalidateQueries({ queryKey: ['bill'] })
      return s
    },
    enabled: !!reference,
    refetchInterval: (q) => (q.state.data?.status === 'PENDING' && q.state.dataUpdateCount < 30 ? 4000 : false),
  })
}

export const usePayOnline = () =>
  useMutation({ mutationFn: ({ patientId, chargeIds }: { patientId: string; chargeIds: string[] }) => billing.payOnline(patientId, chargeIds) })
