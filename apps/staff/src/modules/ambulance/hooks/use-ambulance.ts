import { useQuery } from '@tanstack/react-query'
import type { Handover, JobPriority, NewCall, NewVitals, Shift, VanState } from '../types'
import { useInvalidating } from '@/lib/api'
import { ambulanceApi } from '../api'

const AMB = ['ambulance'] as const

export const useAmbulanceBoard = () => useQuery({ queryKey: [...AMB, 'board'], queryFn: ambulanceApi.ambulanceBoard, refetchInterval: 10_000 })

export const useAmbulanceJob = (id: string | null) =>
  useQuery({ queryKey: [...AMB, 'job', id], queryFn: () => ambulanceApi.ambulanceJob(id!), enabled: !!id, refetchInterval: 10_000 })

/** Worked out again when the pickup or the destination changes. */
export const useJobRoute = (id: string, ends: string) =>
  useQuery({ queryKey: [...AMB, 'route', id, ends], queryFn: () => ambulanceApi.jobRoute(id), staleTime: 5 * 60_000, refetchInterval: false })

export const useMapConfig = () => useQuery({ queryKey: [...AMB, 'map-config'], queryFn: ambulanceApi.mapConfig, staleTime: Infinity, refetchInterval: false })

export const useAmbulancePrice = () => useQuery({ queryKey: [...AMB, 'price'], queryFn: ambulanceApi.ambulancePrice, refetchInterval: false })

export const useSetAmbulancePrice = () => useInvalidating(AMB, ambulanceApi.setAmbulancePrice)

export const useJobFee = (id: string, enabled: boolean) =>
  useQuery({ queryKey: [...AMB, 'fee', id], queryFn: () => ambulanceApi.jobFee(id), enabled, refetchInterval: 30_000 })

export const useCrewVideo = () => useInvalidating(AMB, ambulanceApi.crewVideo)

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

export const useCrewScene = () => useQuery({ queryKey: [...AMB, 'scene'], queryFn: ambulanceApi.crewScene, refetchInterval: 5_000 })
export const useCrewHold = () => useInvalidating(AMB, ambulanceApi.crewHold)
export const useCrewClear = () => useInvalidating(AMB, ambulanceApi.crewClear)
export const useCrewSos = () => useInvalidating(AMB, ambulanceApi.crewSos)
export const useAlerts = () => useQuery({ queryKey: [...AMB, 'alerts'], queryFn: ambulanceApi.alerts, refetchInterval: 5_000 })
export const useSosSeen = () => useInvalidating(AMB, ambulanceApi.sosSeen)
export const useDestinations = () => useQuery({ queryKey: [...AMB, 'destinations'], queryFn: ambulanceApi.destinations, refetchInterval: 30_000 })
export const useLookBack = (id: string | null) => useQuery({ queryKey: [...AMB, 'look-back', id], queryFn: () => ambulanceApi.lookBack(id!), enabled: !!id, refetchInterval: false })
export const useOnset = () => useInvalidating(AMB, ambulanceApi.onset)
export const useAddLesson = () => useInvalidating(AMB, ambulanceApi.addLesson)
export const useLessonDone = () => useInvalidating(AMB, ambulanceApi.lessonDone)

export const useHospitals = () => useQuery({ queryKey: ['hospitals'], queryFn: ambulanceApi.hospitals })
export const useAddHospital = () => useInvalidating(['hospitals'], ambulanceApi.addHospital)
export const useChangeHospital = () => useInvalidating(['hospitals'], ambulanceApi.changeHospital)

// The admin's fleet: crew moves, the rota and planned trips. Each change refreshes the whole ambulance cache.
export const useCrew = () => useQuery({ queryKey: [...AMB, 'crew-list'], queryFn: ambulanceApi.crew })
export const useMoveCrew = () => useInvalidating(AMB, ({ staffId, ambulanceId }: { staffId: string; ambulanceId: string | null }) => ambulanceApi.moveCrew(staffId, ambulanceId))
export const useRota = () => useQuery({ queryKey: [...AMB, 'rota'], queryFn: ambulanceApi.rota })
export const useSetShift = () => useInvalidating(AMB, ({ staffId, date, shift }: { staffId: string; date: string; shift: Shift | 'OFF' }) => ambulanceApi.setShift(staffId, date, shift))
export const usePlannedTrips = () => useQuery({ queryKey: [...AMB, 'trips'], queryFn: ambulanceApi.trips, refetchInterval: 30_000 })
export const useConfirmTrip = () => useInvalidating(AMB, ({ id, ambulanceId }: { id: string; ambulanceId: string }) => ambulanceApi.confirmTrip(id, ambulanceId))
export const useTripDone = () => useInvalidating(AMB, ambulanceApi.tripDone)
export const useCancelTrip = () => useInvalidating(AMB, ({ id, reason }: { id: string; reason: string }) => ambulanceApi.cancelTrip(id, reason))
