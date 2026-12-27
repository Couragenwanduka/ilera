import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NewOrder } from '../types'
import { labApi } from '../api'

const LAB = ['lab'] as const

export const useLabTests = () => useQuery({ queryKey: [...LAB, 'tests'], queryFn: labApi.labTests, staleTime: Infinity, refetchInterval: false })

export const useOrders = () => useQuery({ queryKey: [...LAB, 'orders'], queryFn: labApi.orders })

export const useResultsToReview = () => useQuery({ queryKey: [...LAB, 'review'], queryFn: labApi.resultsToReview })

export const useResult = (id: string | null) =>
  useQuery({ queryKey: [...LAB, 'result', id], queryFn: () => labApi.result(id!), enabled: !!id, refetchInterval: false })

const useLabMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: LAB }) })
}

export const usePlaceOrder = () => useLabMutation((o: NewOrder) => labApi.placeOrder(o))

export const useCancelOrder = () => useLabMutation(labApi.cancelOrder)

export const useCollectSample = () => useLabMutation(labApi.collect)

export const useSendResult = () => useLabMutation(labApi.report)

export const useSignResult = () => useLabMutation(({ id, message }: { id: string; message: string }) => labApi.signResult(id, message))
