import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
