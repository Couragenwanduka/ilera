import { post, request } from '@/lib/api'
import type { CallInfo, CallNote, CallPass, OnlineVisit, RecordPart, Shared } from './types'

export const callsApi = {
  startCall: (conversationId: string, video: boolean) => post<CallInfo>('/calls', { conversationId, video }),
  incomingCalls: () => request<CallInfo[]>('/calls/incoming'),
  callInfo: (id: string) => request<CallInfo>(`/calls/${id}`),
  answerCall: (id: string) => post<CallInfo>(`/calls/${id}/answer`),
  endCall: (id: string) => post<CallInfo>(`/calls/${id}/end`),
  callPass: (id: string) => post<CallPass>(`/calls/${id}/pass`),
  invite: (id: string, userId: string) => post<CallInfo>(`/calls/${id}/invite`, { userId }),
  setAbout: (id: string, patientId: string | null) => request<CallInfo>(`/calls/${id}/about`, { method: 'PUT', body: JSON.stringify({ patientId }) }),
  notes: (id: string) => request<CallNote[]>(`/calls/${id}/notes`),
  addNote: ({ id, body, toRecord }: { id: string; body: string; toRecord: boolean }) => post<CallNote[]>(`/calls/${id}/notes`, { body, toRecord }),
  share: (id: string, part: RecordPart) => post<Shared>(`/calls/${id}/share`, { part }),
  stopSharing: (id: string) => post<void>(`/calls/${id}/share/stop`),
  shared: (id: string) => request<Shared | undefined>(`/calls/${id}/shared`).then((s) => s ?? null),
  onlineToday: () => request<OnlineVisit[]>('/online-visits/today'),
  letIn: (appointmentId: string, video: boolean) => post<CallInfo>(`/online-visits/${appointmentId}/let-in`, { video }),
}
