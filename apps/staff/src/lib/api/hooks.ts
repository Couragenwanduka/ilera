import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './http'
import type { NewOrder, NewPrescription, NewReading, WalkIn } from './types'

// Everything on the clinic floor shares one key, so any change refreshes every list.
const FLOOR = ['floor'] as const

export const useFrontDesk = () => useQuery({ queryKey: [...FLOOR, 'desk'], queryFn: api.frontDesk })
export const useQueue = () => useQuery({ queryKey: [...FLOOR, 'queue'], queryFn: api.queue })
export const useVisit = (id: string | null) =>
  useQuery({ queryKey: [...FLOOR, 'visit', id], queryFn: () => api.visit(id!), enabled: !!id, refetchInterval: false })
export const useDoctorDay = () => useQuery({ queryKey: [...FLOOR, 'doctor-day'], queryFn: api.doctorToday })

const useFloorMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: FLOOR }) })
}

export const useCheckIn = () => useFloorMutation(api.checkIn)
export const useWalkIn = () => useFloorMutation((w: WalkIn) => api.walkIn(w))
export const useRecordVitals = () => useFloorMutation(({ id, reading }: { id: string; reading: NewReading }) => api.recordVitals(id, reading))
export const useStartVisit = () => useFloorMutation(api.startVisit)
export const useFinishVisit = () => useFloorMutation(api.finishVisit)

// ---- Lab ---------------------------------------------------------------------------------
const LAB = ['lab'] as const

export const useLabTests = () => useQuery({ queryKey: [...LAB, 'tests'], queryFn: api.labTests, staleTime: Infinity, refetchInterval: false })
export const useOrders = () => useQuery({ queryKey: [...LAB, 'orders'], queryFn: api.orders })
export const useResultsToReview = () => useQuery({ queryKey: [...LAB, 'review'], queryFn: api.resultsToReview })
export const useResult = (id: string | null) =>
  useQuery({ queryKey: [...LAB, 'result', id], queryFn: () => api.result(id!), enabled: !!id, refetchInterval: false })
export const usePatientSearch = (q: string) =>
  useQuery({ queryKey: ['patient-search', q], queryFn: () => api.searchPatients(q), enabled: q.trim().length >= 2, refetchInterval: false })

const useLabMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: LAB }) })
}
export const usePlaceOrder = () => useLabMutation((o: NewOrder) => api.placeOrder(o))
export const useCancelOrder = () => useLabMutation(api.cancelOrder)
export const useSignResult = () => useLabMutation(({ id, message }: { id: string; message: string }) => api.signResult(id, message))

// ---- Pharmacy ----------------------------------------------------------------------------
const RX = ['rx'] as const

export const useMedicines = () => useQuery({ queryKey: [...RX, 'medicines'], queryFn: api.medicines })
export const usePharmacyQueue = () => useQuery({ queryKey: [...RX, 'queue'], queryFn: api.pharmacyQueue })
export const useVisitPrescriptions = (visitId: string | null) =>
  useQuery({ queryKey: [...RX, 'visit', visitId], queryFn: () => api.prescriptionsForVisit(visitId!), enabled: !!visitId })

const useRxMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: RX }) })
}
export const usePrescribe = () => useRxMutation((rx: NewPrescription) => api.prescribe(rx))
export const useCancelPrescription = () => useRxMutation(api.cancelPrescription)
export const useStartPrescription = () => useRxMutation(api.startPrescription)
export const useReadyPrescription = () => useRxMutation(api.readyPrescription)
export const useCollectPrescription = () => useRxMutation(api.collectPrescription)
export const useCountMedicine = () => useRxMutation(({ id, inStock }: { id: string; inStock: number }) => api.countMedicine(id, inStock))
