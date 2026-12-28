import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Checklist, NewAdmission } from '../types'
import { useInvalidating } from '@/lib/api'
import { wardApi } from '../api'

export const useBedForecast = () => useQuery({ queryKey: ['beds', 'forecast'], queryFn: wardApi.bedForecast, refetchInterval: 60_000 })

const BEDS = ['beds'] as const

export const useWards = () => useQuery({ queryKey: [...BEDS, 'wards'], queryFn: wardApi.wards })

export const useWard = (id: string | null) => useQuery({ queryKey: [...BEDS, 'ward', id], queryFn: () => wardApi.ward(id!), enabled: !!id })

export const useWaitingForBeds = () => useQuery({ queryKey: [...BEDS, 'waiting'], queryFn: wardApi.waitingForBeds })

export const useMyAdmissions = () => useQuery({ queryKey: [...BEDS, 'mine'], queryFn: wardApi.myAdmissions })

export const useAdmission = (id: string | null) =>
  useQuery({ queryKey: [...BEDS, 'admission', id], queryFn: () => wardApi.admission(id!), enabled: !!id })

export const useRequestBed = () => useInvalidating(BEDS, (a: NewAdmission) => wardApi.requestBed(a))

export const useGiveBed = () => useInvalidating(BEDS, ({ id, bedId }: { id: string; bedId: string }) => wardApi.giveBed(id, bedId))

export const useCancelAdmission = () => useInvalidating(BEDS, wardApi.cancelAdmission)

export const useDischarge = () => useInvalidating(BEDS, ({ id, summary, checklist }: { id: string; summary: string; checklist: Checklist }) => wardApi.discharge(id, summary, checklist))

export const useCleanBed = () => useInvalidating(BEDS, wardApi.cleanBed)

export const useExpectedHome = () => useInvalidating(BEDS, wardApi.expectedHome)

export const useRound = (wardId: string | null, time: string | null) =>
  useQuery({ queryKey: ['round', wardId, time], queryFn: () => wardApi.round(wardId!, time), enabled: !!wardId })
export const useRecordDose = () => useInvalidating(['round'], wardApi.recordDose)

export const useHandover = (wardId: string | null) =>
  useQuery({ queryKey: ['handover', wardId], queryFn: () => wardApi.handover(wardId!), enabled: !!wardId })
export const useWriteHandover = () => useInvalidating(['handover'], wardApi.writeHandover)

export const useTasks = (wardId: string | null) => useQuery({ queryKey: ['tasks', wardId], queryFn: () => wardApi.tasks(wardId) })
export const useAddTask = () => useInvalidating(['tasks'], wardApi.addTask)
export const useTaskDone = () => useInvalidating(['tasks'], wardApi.taskDone)
export const useTaskReopen = () => useInvalidating(['tasks'], wardApi.taskReopen)

export const useObs = (admissionId: string | null) =>
  useQuery({ queryKey: ['obs', admissionId], queryFn: () => wardApi.obs(admissionId!), enabled: !!admissionId })

/** Saving obs also changes the ward list's last score, which comes from the handover. */
export const useRecordObs = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: wardApi.recordObs,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['obs'] }); void qc.invalidateQueries({ queryKey: ['handover'] }); void qc.invalidateQueries({ queryKey: ['menu-counts'] })
    },
  })
}

/** The due time shows on the ward list (from the handover) and in the menu count. */
export const useSetObsEvery = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: wardApi.setObsEvery,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['handover'] }); void qc.invalidateQueries({ queryKey: ['menu-counts'] }) },
  })
}

export const useShift = () => useQuery({ queryKey: ['shift'], queryFn: wardApi.shift, refetchInterval: 30_000 })

export const useMedOrders = (admissionId: string | null) =>
  useQuery({ queryKey: ['ward-meds', admissionId], queryFn: () => wardApi.orders(admissionId!), enabled: !!admissionId })
export const useOrderMed = () => useInvalidating(['ward-meds'], wardApi.order)
export const useStopMed = () => useInvalidating(['ward-meds'], wardApi.stopOrder)

export const usePrn = (wardId: string | null) =>
  useQuery({ queryKey: ['round', 'prn', wardId], queryFn: () => wardApi.prn(wardId!), enabled: !!wardId, refetchInterval: 60_000 })
export const useGivePrn = () => useInvalidating(['round'], wardApi.givePrn)

export const useCupboard = (wardId: string | null) =>
  useQuery({ queryKey: ['cupboard', wardId], queryFn: () => wardApi.cupboard(wardId!), enabled: !!wardId })
export const useCupboardMoves = (wardId: string, medicineId: string | null) =>
  useQuery({ queryKey: ['cupboard', wardId, 'moves', medicineId], queryFn: () => wardApi.cupboardMoves(wardId, medicineId!), enabled: !!medicineId })
export const useIssue = () => useInvalidating(['cupboard'], wardApi.issue)
export const useCount = () => useInvalidating(['cupboard'], wardApi.count)
