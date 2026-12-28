import { useQuery } from '@tanstack/react-query'
import { useInvalidating } from '@/lib/api'
import { deathApi } from '../api'

const D = ['deaths'] as const
export const usePrepare = (q: { patientId?: string; erCaseId?: string }) =>
  useQuery({ queryKey: [...D, 'prepare', q.patientId, q.erCaseId], queryFn: () => deathApi.prepare(q), enabled: !!(q.patientId || q.erCaseId), refetchInterval: false })
export const useDeaths = () => useQuery({ queryKey: [...D, 'list'], queryFn: deathApi.list })
export const useDeath = (id: string | null) => useQuery({ queryKey: [...D, id], queryFn: () => deathApi.get(id!), enabled: !!id })
export const useColleagues = () => useQuery({ queryKey: ['colleagues'], queryFn: deathApi.colleagues, staleTime: 5 * 60_000 })

export const useSignDeath = () => useInvalidating(D, deathApi.sign)
export const useMortuary = () => useInvalidating(D, deathApi.mortuary)
export const usePoliceCleared = () => useInvalidating(D, deathApi.policeCleared)
export const useBelongings = () => useInvalidating(D, deathApi.belongings)
export const useIdCheck = () => useInvalidating(D, deathApi.idCheck)
export const useReleaseForm = () => useInvalidating(D, deathApi.form)
export const useBillTalk = () => useInvalidating(D, deathApi.billTalk)
export const useRelease = () => useInvalidating(D, deathApi.release)
export const useFamilyCall = () => useInvalidating(D, deathApi.familyCall)

export const useCertificate = (id: string | null) => useQuery({ queryKey: [...D, id, 'certificate'], queryFn: () => deathApi.certificate(id!), enabled: !!id })

export const useCertify = () => useInvalidating(D, deathApi.certify)
