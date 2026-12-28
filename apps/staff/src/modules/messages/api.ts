import { post, request, requestBlob } from '@/lib/api'
import type { Contact, ConversationSummary, Thread, ThreadItem } from './types'

export const messagesApi = {
  conversations: () => request<ConversationSummary[]>('/messages'),
  unreadMessages: () => request<{ count: number }>('/messages/unread'),
  contacts: () => request<Contact[]>('/messages/contacts'),
  conversationWith: (userId: string) => post<ConversationSummary>(`/messages/with/${userId}`),
  thread: (id: string) => request<Thread>(`/messages/${id}`),
  sendMessage: (id: string, text: string) => post<ThreadItem>(`/messages/${id}`, { text }),
  sendFile: (id: string, file: File, text: string) => {
    const form = new FormData()
    form.append('file', file)
    if (text) form.append('text', text)
    return request<ThreadItem>(`/messages/${id}/files`, { method: 'POST', body: form })
  },
  file: (attachmentId: string) => requestBlob(`/messages/files/${attachmentId}`),
}
