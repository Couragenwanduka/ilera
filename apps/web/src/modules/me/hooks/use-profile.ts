import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { meApi } from '../api'

export const useProfile = () => useQuery({ queryKey: ['me', 'profile'], queryFn: meApi.profile })

export const useChangeProfile = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: meApi.change, onSuccess: (p) => qc.setQueryData(['me', 'profile'], p) })
}
