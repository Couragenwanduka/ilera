import { useQuery } from '@tanstack/react-query'
import type { Handover, JobPriority, NewCall, NewVitals, VanState } from '../types'
import { useInvalidating } from '@/lib/api'
import { ambulanceApi } from '../api'

const AMB = ['ambulance'] as const

export const useAmbulanceBoard = () => useQuery({ queryKey: [...AMB, 'board'], queryFn: ambulanceApi.ambulanceBoard, refetchInterval: 10_000 })

export const useAmbulanceJob = (id: string | null) =>
  useQuery({ queryKey: [...AMB, 'job', id], queryFn: () => ambulanceApi.ambulanceJob(id!), enabled: !!id, refetchInterval: 10_000 })

export const useCrewMe = () => useQuery({ queryKey: [...AMB, 'crew'], queryFn: ambulanceApi.crewMe, refetchInterval: 10_000 })

export const useNewCall = () => useInvalidating(AMB, (c: NewCall) => ambulanceApi.newCall(c))

export const useTriageJob = () => useInvalidating(AMB, ({ id, priority }: { id: string; priority: JobPriority }) => ambulanceApi.triageJob(id, priority))

export const useDispatchJob = () => useInvalidating(AMB, ({ id, ambulanceId }: { id: string; ambulanceId: string }) => ambulanceApi.dispatchJob(id, ambulanceId))

export const useJobDestination = () => useInvalidating(AMB, ({ id, destination }: { id: string; destination: string }) => ambulanceApi.jobDestination(id, destination))

export const useJobNote = () => useInvalidating(AMB, ({ id, text }: { id: string; text: string }) => ambulanceApi.jobNote(id, text))

export const useStopJob = () =>
  useInvalidating(AMB, ({ id, text, passOn }: { id: string; text: string; passOn: boolean }) => (passOn ? ambulanceApi.passOnJob(id, text) : ambulanceApi.cancelJob(id, text)))

export const useAcceptHandover = () => useInvalidating(AMB, ambulanceApi.acceptHandover)

export const useSetVanState = () => useInvalidating(AMB, ({ id, state, note }: { id: string; state: VanState; note?: string }) => ambulanceApi.setVanState(id, state, note))

export const useCrewOnScene = () => useInvalidating(AMB, ambulanceApi.crewOnScene)

export const useCrewLeaving = () => useInvalidating(AMB, ambulanceApi.crewLeaving)

export const useCrewAction = () => useInvalidating(AMB, ambulanceApi.crewAction)

export const useCrewVitals = () => useInvalidating(AMB, (v: NewVitals) => ambulanceApi.crewVitals(v))

export const useCrewHandover = () => useInvalidating(AMB, (h: Handover) => ambulanceApi.crewHandover(h))

export const useCrewVanReady = () => useInvalidating(AMB, ambulanceApi.crewVanReady)
