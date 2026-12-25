import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './http'
import type { NewReading, WalkIn } from './types'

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
