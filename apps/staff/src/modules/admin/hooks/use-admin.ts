import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import { adminApi } from '../api'
import type { ActivityKind } from '../types'

const A = ['admin'] as const
export const useOverview = () => useQuery({ queryKey: [...A, 'overview'], queryFn: adminApi.overview, refetchInterval: 60_000 })
export const useDayVisits = (day: string) => useQuery({ queryKey: [...A, 'visits', day], queryFn: () => adminApi.visits(day), placeholderData: keepPreviousData })
export const useMoveVisit = () => useInvalidating(A, adminApi.move)
export const useAccounts = (q: string) => useQuery({ queryKey: [...A, 'accounts', q], queryFn: () => adminApi.accounts(q), placeholderData: keepPreviousData })
export const useRoles = () => useQuery({ queryKey: [...A, 'roles'], queryFn: adminApi.roles, staleTime: Infinity })
export const useActivity = (day: string, kind: ActivityKind | '') =>
  useQuery({ queryKey: [...A, 'activity', day, kind], queryFn: () => adminApi.activity(day, kind), placeholderData: keepPreviousData })
export const usePeople = () => useQuery({ queryKey: [...A, 'people'], queryFn: adminApi.people })
export const useAddPerson = () => useInvalidating(A, adminApi.addPerson)
export const useSetupCode = () => useInvalidating(A, adminApi.setupCode)
export const useSetActive = () => useInvalidating(A, adminApi.setActive)
export const useDepartmentList = () => useQuery({ queryKey: ['departments'], queryFn: adminApi.departments })
export const useAddDepartment = () => useInvalidating(['departments'], adminApi.addDepartment)
export const useAddDoctor = () => useInvalidating(A, adminApi.addDoctor)
export const useDoctorList = () => useQuery({ queryKey: ['doctors'], queryFn: adminApi.doctors, staleTime: 5 * 60_000 })
export const useDeskLink = () => useInvalidating(A, adminApi.deskLink)

export const useTheatres = () => useQuery({ queryKey: [...A, 'theatres'], queryFn: adminApi.theatres, staleTime: Infinity })
export const useClosures = () => useQuery({ queryKey: [...A, 'closures'], queryFn: adminApi.closures })
export const useCloseTheatre = () => useInvalidating(A, adminApi.closeTheatre)
export const useReopenTheatre = () => useInvalidating(A, adminApi.reopenTheatre)
export const useOnCall = () => useQuery({ queryKey: [...A, 'on-call'], queryFn: adminApi.onCall })
export const useSetOnCall = () => useInvalidating(A, adminApi.setOnCall)
