import { request, requestBlob } from '@/lib/api'
import type { CallInfo, Contact, Conversation, Thread, ThreadItem, Waiting } from './types'

const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const messages = {
  list: () => request<Conversation[]>('/messages'),
  contacts: () => request<Contact[]>('/messages/contacts'),
  with: (doctorId: string) => post<Conversation>(`/messages/with/${doctorId}`),
  thread: (id: string) => request<Thread>(`/messages/${id}`),
  send: (id: string, text: string) => post<ThreadItem>(`/messages/${id}`, { text }),
  sendFile: (id: string, file: File, text: string) => {
    const form = new FormData()
    form.append('file', file)
    if (text) form.append('text', text)
    return request<ThreadItem>(`/messages/${id}/files`, { method: 'POST', body: form })
  },
  file: (attachmentId: string) => requestBlob(`/messages/files/${attachmentId}`),
}

export const calls = {
  waiting: (appointmentId: string) => post<Waiting>(`/online-visits/${appointmentId}/waiting`),
  info: (id: string) => request<CallInfo>(`/calls/${id}`),
  pass: (id: string) => post<{ token: string; url: string; iceServers: RTCIceServer[] }>(`/calls/${id}/pass`),
  end: (id: string) => post<CallInfo>(`/calls/${id}/end`),
}
