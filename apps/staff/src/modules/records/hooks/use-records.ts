import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { recordsApi } from '../api'

export const usePatientSearch = (q: string) =>
  useQuery({ queryKey: ['patient-search', q], queryFn: () => recordsApi.searchPatients(q), enabled: q.trim().length >= 2, refetchInterval: false })

export const useMyPatients = (q: string) =>
  useQuery({ queryKey: ['records', 'mine', q], queryFn: () => recordsApi.mine(q.trim()), placeholderData: keepPreviousData })

export const useRecord = (id: string | undefined) =>
  useQuery({ queryKey: ['records', id], queryFn: () => recordsApi.record(id!), enabled: !!id })

export const useAddAllergy = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: recordsApi.addAllergy, onSuccess: (_, v) => qc.invalidateQueries({ queryKey: ['records', v.id] }) })
}
