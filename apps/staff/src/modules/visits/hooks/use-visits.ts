import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NewReading, WalkIn } from '../types'
import { visitsApi } from '../api'

// Everything on the clinic floor shares one key, so any change refreshes every list.
const FLOOR = ['floor'] as const

export const useFrontDesk = () => useQuery({ queryKey: [...FLOOR, 'desk'], queryFn: visitsApi.frontDesk })

export const useQueue = () => useQuery({ queryKey: [...FLOOR, 'queue'], queryFn: visitsApi.queue })

export const useVisit = (id: string | null) =>
  useQuery({ queryKey: [...FLOOR, 'visit', id], queryFn: () => visitsApi.visit(id!), enabled: !!id, refetchInterval: false })

export const useDoctorDay = () => useQuery({ queryKey: [...FLOOR, 'doctor-day'], queryFn: visitsApi.doctorToday })

const useFloorMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: FLOOR }) })
}

export const useCheckIn = () => useFloorMutation(visitsApi.checkIn)

export const useMarkMissed = () => useFloorMutation(visitsApi.markMissed)

export const useTextReminder = () => useFloorMutation(visitsApi.textReminder)

export const useMissedForecast = () => useQuery({ queryKey: [...FLOOR, 'forecast', 'missed'], queryFn: visitsApi.missedForecast, refetchInterval: 60_000 })

export const useWalkIn = () => useFloorMutation((w: WalkIn) => visitsApi.walkIn(w))

export const useRecordVitals = () => useFloorMutation(({ id, reading }: { id: string; reading: NewReading }) => visitsApi.recordVitals(id, reading))

export const useStartVisit = () => useFloorMutation(visitsApi.startVisit)

export const useFinishVisit = () => useFloorMutation(visitsApi.finishVisit)

export const useVisitNote = (id: string | null) => useQuery({ queryKey: ['note', id], queryFn: () => visitsApi.note(id!), enabled: !!id, refetchInterval: false })
export const useSaveNote = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: visitsApi.saveNote, onSuccess: (n) => qc.setQueryData(['note', n.visitId], n) })
}
export const useOnTheWay = () => useQuery({ queryKey: ['visits', 'on-the-way'], queryFn: visitsApi.onTheWay, refetchInterval: 60_000 })
