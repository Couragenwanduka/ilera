import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { familyApi } from '../api'
import type { Access, Family } from '../types'

export const useFamily = () => useQuery({ queryKey: ['me', 'family'], queryFn: familyApi.family })

const useSetFamily = () => {
  const qc = useQueryClient()
  return (f: Family) => {
    qc.setQueryData(['me', 'family'], f)
    void qc.invalidateQueries({ queryKey: ['me', 'home'] })
  }
}

export const useAskFamily = () => useMutation({ mutationFn: familyApi.ask, onSuccess: useSetFamily() })

export const useAnswerFamily = () =>
  useMutation({ mutationFn: ({ id, yes }: { id: string; yes: boolean }) => familyApi.answer(id, yes), onSuccess: useSetFamily() })

export const useEndFamily = () => useMutation({ mutationFn: familyApi.end, onSuccess: useSetFamily() })

export const useFamilyAccess = () =>
  useMutation({ mutationFn: ({ id, access }: { id: string; access: Access }) => familyApi.setAccess(id, access), onSuccess: useSetFamily() })

export const useStay = (memberId: string | undefined) =>
  useQuery({ queryKey: ['me', 'stay', memberId], queryFn: () => familyApi.stay(memberId!), enabled: !!memberId })

export const useFamilyAmbulance = (memberId: string | undefined) =>
  useQuery({ queryKey: ['me', 'family-ambulance', memberId], queryFn: () => familyApi.ambulance(memberId!), enabled: !!memberId, refetchInterval: 15000 })
