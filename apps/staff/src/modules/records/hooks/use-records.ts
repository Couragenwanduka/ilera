import { useQuery } from '@tanstack/react-query'
import { recordsApi } from '../api'

export const usePatientSearch = (q: string) =>
  useQuery({ queryKey: ['patient-search', q], queryFn: () => recordsApi.searchPatients(q), enabled: q.trim().length >= 2, refetchInterval: false })
