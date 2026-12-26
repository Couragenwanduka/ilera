import type { Contact } from '@/modules/messages'

export type CallStatus = 'RINGING' | 'LIVE' | 'ENDED' | 'MISSED' | 'DECLINED'

export type CallInfo = {
  id: string; status: CallStatus; video: boolean; startedByMe: boolean; with: Contact | null
  conversationId: string | null; appointmentId: string | null; createdAt: string; answeredAt: string | null; endedAt: string | null
}

export type CallPass = { token: string; url: string; expiresAt: string }

export type OnlineVisit = {
  appointmentId: string; time: string; patient: Contact | null; reason: string | null; status: string; waiting: boolean; call: CallInfo | null
}
