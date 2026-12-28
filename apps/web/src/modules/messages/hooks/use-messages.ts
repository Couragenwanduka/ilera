import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { messages } from '../api'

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

export const useSendFile = () => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: ({ id, file, text }: { id: string; file: File; text: string }) => messages.sendFile(id, file, text), onSuccess: () => qc.invalidateQueries({ queryKey: ['messages'] }) })
}

/** A sent file as a local URL, fetched with the sign-in. Freed when no longer shown. */
export const useFileUrl = (attachmentId: string) => {
  const q = useQuery({ queryKey: ['messages', 'file', attachmentId], queryFn: () => messages.file(attachmentId), staleTime: Infinity, gcTime: 60_000 })
  const url = useMemo(() => (q.data ? URL.createObjectURL(q.data) : null), [q.data])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return { url, error: q.error }
}
