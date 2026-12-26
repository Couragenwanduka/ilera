import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { messages } from '../../lib/api/messages'

export const useConversations = () => useQuery({ queryKey: ['messages', 'list'], queryFn: messages.list, refetchInterval: 15_000 })
export const useMessageContacts = () => useQuery({ queryKey: ['messages', 'contacts'], queryFn: messages.contacts })
export const useThread = (id: string | undefined) =>
  useQuery({ queryKey: ['messages', 'thread', id], queryFn: () => messages.thread(id!), enabled: !!id, refetchInterval: 5_000 })

export const useOpenWith = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: messages.with, onSuccess: () => qc.invalidateQueries({ queryKey: ['messages'] }) })
}
export const useSend = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ id, text }: { id: string; text: string }) => messages.send(id, text), onSuccess: () => qc.invalidateQueries({ queryKey: ['messages'] }) })
}
