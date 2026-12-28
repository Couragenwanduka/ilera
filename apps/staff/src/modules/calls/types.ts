import type { Contact } from '@/modules/messages'

export type CallStatus = 'RINGING' | 'LIVE' | 'ENDED' | 'MISSED' | 'DECLINED'

export type CallInfo = {
  id: string; status: CallStatus; video: boolean; startedByMe: boolean; with: Contact | null
  conversationId: string | null; appointmentId: string | null; createdAt: string; answeredAt: string | null; endedAt: string | null
  about: { patientId: string; name: string; hospitalNumber: string | null; setBy: string | null } | null
  guests: CallGuest[]; guest: boolean
}

export type CallGuest = { id: string; name: string; role: string | null; status: 'INVITED' | 'JOINED' | 'DECLINED' | 'MISSED' | 'LEFT' }

export type CallNote = { id: string; body: string; toRecord: boolean; by: string | null; mine: boolean; at: string }
export type RecordPart = 'ALLERGIES' | 'MEDICINES' | 'VITALS' | 'RESULTS' | 'STAYS'
export type Shared = { patientId: string; part: RecordPart; title: string; lines: string[]; by: string | null; mine: boolean; at: string }

export type CallPass = { token: string; url: string; expiresAt: string; iceServers: RTCIceServer[] }

export type OnlineVisit = {
  appointmentId: string; time: string; patient: Contact | null; reason: string | null; status: string; waiting: boolean; call: CallInfo | null
}
