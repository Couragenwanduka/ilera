import { post, request } from '@/lib/api'
import type { CallInfo, CallPass, OnlineVisit } from './types'

export const callsApi = {
  startCall: (conversationId: string, video: boolean) => post<CallInfo>('/calls', { conversationId, video }),
  incomingCalls: () => request<CallInfo[]>('/calls/incoming'),
  callInfo: (id: string) => request<CallInfo>(`/calls/${id}`),
  answerCall: (id: string) => post<CallInfo>(`/calls/${id}/answer`),
  endCall: (id: string) => post<CallInfo>(`/calls/${id}/end`),
  callPass: (id: string) => post<CallPass>(`/calls/${id}/pass`),
  onlineToday: () => request<OnlineVisit[]>('/online-visits/today'),
  letIn: (appointmentId: string, video: boolean) => post<CallInfo>(`/online-visits/${appointmentId}/let-in`, { video }),
}
