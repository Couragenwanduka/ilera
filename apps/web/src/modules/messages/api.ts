import { request } from '@/lib/api'
import type { CallInfo, Contact, Conversation, Thread, ThreadItem, Waiting } from './types'

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const messages = {
  list: () => request<Conversation[]>('/messages'),
  contacts: () => request<Contact[]>('/messages/contacts'),
  with: (doctorId: string) => post<Conversation>(`/messages/with/${doctorId}`),
  thread: (id: string) => request<Thread>(`/messages/${id}`),
  send: (id: string, text: string) => post<ThreadItem>(`/messages/${id}`, { text }),
}

export const calls = {
  waiting: (appointmentId: string) => post<Waiting>(`/online-visits/${appointmentId}/waiting`),
  info: (id: string) => request<CallInfo>(`/calls/${id}`),
  pass: (id: string) => post<{ token: string; url: string }>(`/calls/${id}/pass`),
  end: (id: string) => post<CallInfo>(`/calls/${id}/end`),
}
