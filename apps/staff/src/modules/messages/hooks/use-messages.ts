import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { messagesApi } from '../api'

const MSG = ['messages'] as const

export const useConversations = () => useQuery({ queryKey: [...MSG, 'list'], queryFn: messagesApi.conversations, refetchInterval: 8_000 })

export const useUnreadMessages = (enabled: boolean) => useQuery({ queryKey: [...MSG, 'unread'], queryFn: messagesApi.unreadMessages, enabled, refetchInterval: 15_000 })

export const useContacts = () => useQuery({ queryKey: [...MSG, 'contacts'], queryFn: messagesApi.contacts, staleTime: 5 * 60_000, refetchInterval: false })

export const useThread = (id: string | null) =>
  useQuery({ queryKey: [...MSG, 'thread', id], queryFn: () => messagesApi.thread(id!), enabled: !!id, refetchInterval: 4_000 })

const useMsgMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: MSG }) })
}

export const useConversationWith = () => useMsgMutation(messagesApi.conversationWith)

export const useSendFile = () => useMsgMutation(({ id, file, text }: { id: string; file: File; text: string }) => messagesApi.sendFile(id, file, text))

/** A sent file as a local URL, fetched with the sign-in. Freed when no longer shown. */
export const useFileUrl = (attachmentId: string) => {
  const q = useQuery({ queryKey: ['messages', 'file', attachmentId], queryFn: () => messagesApi.file(attachmentId), staleTime: Infinity, gcTime: 60_000 })
  const url = useMemo(() => (q.data ? URL.createObjectURL(q.data) : null), [q.data])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return { url, error: q.error }
}

export const useSendMessage = () => useMsgMutation(({ id, text }: { id: string; text: string }) => messagesApi.sendMessage(id, text))

/** Opens (or reuses) the conversation with one person and sends them a message. */
export const useMessagePerson = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, text }: { userId: string; text: string }) => {
      const c = await messagesApi.conversationWith(userId)
      return messagesApi.sendMessage(c.id, text)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: MSG }),
  })
}
