import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import type { NewPrescription } from '../types'
import { pharmacyApi } from '../api'

export const useStockForecast = () => useQuery({ queryKey: ['rx', 'forecast'], queryFn: pharmacyApi.stockForecast, refetchInterval: 60_000 })

const RX = ['rx'] as const

export const useMedicines = () => useQuery({ queryKey: [...RX, 'medicines'], queryFn: pharmacyApi.medicines })

export const usePharmacyQueue = () => useQuery({ queryKey: [...RX, 'queue'], queryFn: pharmacyApi.pharmacyQueue })

export const useVisitPrescriptions = (visitId: string | null) =>
  useQuery({ queryKey: [...RX, 'visit', visitId], queryFn: () => pharmacyApi.prescriptionsForVisit(visitId!), enabled: !!visitId })

const useRxMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: RX }) })
}

export const usePrescribe = () => useRxMutation((rx: NewPrescription) => pharmacyApi.prescribe(rx))

export const useCancelPrescription = () => useRxMutation(pharmacyApi.cancelPrescription)

export const useStartPrescription = () => useRxMutation(pharmacyApi.startPrescription)

export const useReadyPrescription = () => useRxMutation(pharmacyApi.readyPrescription)

export const useCollectPrescription = () => useRxMutation(pharmacyApi.collectPrescription)

export const useCountMedicine = () => useRxMutation(({ id, inStock }: { id: string; inStock: number }) => pharmacyApi.countMedicine(id, inStock))

const R = ['restock'] as const
export const useRestock = () => useQuery({ queryKey: [...R, 'board'], queryFn: pharmacyApi.restock })
export const useRestockSuggestions = () => useQuery({ queryKey: [...R, 'suggestions'], queryFn: pharmacyApi.restockSuggestions })
export const useAskRestock = () => useInvalidating(R, pharmacyApi.askRestock)
export const useCancelRestock = () => useInvalidating(R, pharmacyApi.cancelRestock)
export const useApproveRestock = () => useInvalidating(R, pharmacyApi.approveRestock)
export const useSendBackRestock = () => useInvalidating(R, pharmacyApi.sendBackRestock)
export const useReceiveRestock = () => useInvalidating(R, pharmacyApi.receiveRestock)
export const useExpiry = (days: number) => useQuery({ queryKey: ['expiry', days], queryFn: () => pharmacyApi.expiry(days) })
export const useWriteOff = () => useInvalidating(['expiry'], pharmacyApi.writeOff)
export const useSafety = () => useQuery({ queryKey: ['safety'], queryFn: pharmacyApi.safety, refetchInterval: 30_000 })
