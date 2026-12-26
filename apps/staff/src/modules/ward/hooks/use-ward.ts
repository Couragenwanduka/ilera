import { useQuery } from '@tanstack/react-query'
import type { NewAdmission } from '../types'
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

export const useDischarge = () => useInvalidating(BEDS, ({ id, summary }: { id: string; summary: string }) => wardApi.discharge(id, summary))

export const useCleanBed = () => useInvalidating(BEDS, wardApi.cleanBed)
