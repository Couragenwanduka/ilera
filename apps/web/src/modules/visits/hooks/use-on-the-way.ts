import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { visitsApi } from '../api'

export const useMyDayVisits = () => useQuery({ queryKey: ['me', 'on-the-way'], queryFn: visitsApi.today })

export const useDayReply = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: visitsApi.reply, onSuccess: () => qc.invalidateQueries({ queryKey: ['me', 'on-the-way'] }) })
}
