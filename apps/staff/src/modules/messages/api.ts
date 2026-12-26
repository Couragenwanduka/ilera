import { post, request } from '@/lib/api'
import type { Contact, ConversationSummary, Thread, ThreadItem } from './types'

export const messagesApi = {
  conversations: () => request<ConversationSummary[]>('/messages'),
  unreadMessages: () => request<{ count: number }>('/messages/unread'),
  contacts: () => request<Contact[]>('/messages/contacts'),
  conversationWith: (userId: string) => post<ConversationSummary>(`/messages/with/${userId}`),
  thread: (id: string) => request<Thread>(`/messages/${id}`),
  sendMessage: (id: string, text: string) => post<ThreadItem>(`/messages/${id}`, { text }),
}
