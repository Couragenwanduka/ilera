export type Contact = { id: string; name: string; role: string; sub: string }
export type Conversation = {
  id: string; kind: 'STAFF' | 'PATIENT'; with: Contact | null
  last: { text: string; at: string; mine: boolean } | null; unread: number; openCallId: string | null
}
export type ThreadItem = { type: 'MESSAGE' | 'CALL'; id: number; callId: string | null; mine: boolean; text: string | null; at: string; callStatus: string | null; video: boolean | null; seconds: number | null; attachment: Attachment | null }
export type Attachment = { id: string; name: string; mime: string; size: number }
export type Thread = { conversation: Conversation; items: ThreadItem[] }
export type CallInfo = {
  id: string; status: 'RINGING' | 'LIVE' | 'ENDED' | 'MISSED' | 'DECLINED'; video: boolean; startedByMe: boolean; with: Contact | null
  conversationId: string | null; appointmentId: string | null; createdAt: string; answeredAt: string | null; endedAt: string | null
}
export type Waiting = { appointmentId: string; doctor: string | null; time: string; call: CallInfo | null }
