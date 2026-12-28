import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { callsApi } from '../api'

const MSG = ['messages'] as const

const CALLS = ['calls'] as const

/** Calls ringing for me. The shell checks every 4 seconds so a call is never missed. */
export const useIncomingCalls = (enabled: boolean) =>
  useQuery({ queryKey: [...CALLS, 'incoming'], queryFn: callsApi.incomingCalls, enabled, refetchInterval: 4_000, refetchIntervalInBackground: true })

export const useCallInfo = (id: string) => useQuery({ queryKey: [...CALLS, id], queryFn: () => callsApi.callInfo(id), refetchInterval: 3_000 })

const useCallMutation = <A, R>(fn: (a: A) => Promise<R>) => {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => { qc.invalidateQueries({ queryKey: CALLS }); qc.invalidateQueries({ queryKey: MSG }); qc.invalidateQueries({ queryKey: ['online'] }) } })
}

export const useStartCall = () => useCallMutation(({ conversationId, video }: { conversationId: string; video: boolean }) => callsApi.startCall(conversationId, video))

export const useAnswerCall = () => useCallMutation(callsApi.answerCall)

export const useEndCall = () => useCallMutation(callsApi.endCall)

export const useOnlineToday = () => useQuery({ queryKey: ['online', 'today'], queryFn: callsApi.onlineToday, refetchInterval: 5_000 })

export const useLetIn = () => useCallMutation(({ appointmentId, video }: { appointmentId: string; video: boolean }) => callsApi.letIn(appointmentId, video))

export const useSetAbout = () => useCallMutation(({ id, patientId }: { id: string; patientId: string | null }) => callsApi.setAbout(id, patientId))

export const useCallNotes = (id: string) => useQuery({ queryKey: [...CALLS, id, 'notes'], queryFn: () => callsApi.notes(id), refetchInterval: 5_000 })

export const useAddNote = () => useCallMutation(callsApi.addNote)

/** What is on show in the call. Checked every 3 seconds while the call is open. */
export const useShared = (id: string, open: boolean) =>
  useQuery({ queryKey: [...CALLS, id, 'shared'], queryFn: () => callsApi.shared(id), enabled: open, refetchInterval: 3_000 })

export const useShare = () => useCallMutation(({ id, part }: { id: string; part: import('../types').RecordPart }) => callsApi.share(id, part))

export const useStopSharing = () => useCallMutation(callsApi.stopSharing)

export const useInvite = () => useCallMutation(({ id, userId }: { id: string; userId: string }) => callsApi.invite(id, userId))
