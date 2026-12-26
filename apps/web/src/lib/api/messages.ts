import { request } from './http'

export type Contact = { id: string; name: string; role: string; sub: string }
export type Conversation = {
  id: string; kind: 'STAFF' | 'PATIENT'; with: Contact | null
  last: { text: string; at: string; mine: boolean } | null; unread: number; openCallId: string | null
}
export type ThreadItem = { type: 'MESSAGE' | 'CALL'; id: number; callId: string | null; mine: boolean; text: string | null; at: string; callStatus: string | null; video: boolean | null; seconds: number | null }
export type Thread = { conversation: Conversation; items: ThreadItem[] }
export type CallInfo = {
  id: string; status: 'RINGING' | 'LIVE' | 'ENDED' | 'MISSED' | 'DECLINED'; video: boolean; startedByMe: boolean; with: Contact | null
  conversationId: string | null; appointmentId: string | null; createdAt: string; answeredAt: string | null; endedAt: string | null
}
export type Waiting = { appointmentId: string; doctor: string | null; time: string; call: CallInfo | null }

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
