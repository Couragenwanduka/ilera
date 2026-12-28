import type { CallStatus } from '@/modules/calls'

export type Contact = { id: string; name: string; role: string; sub: string }

export type ConversationSummary = {
  id: string; kind: 'STAFF' | 'PATIENT'; with: Contact | null
  last: { text: string; at: string; mine: boolean } | null; unread: number; openCallId: string | null
}

export type ThreadItem = {
  type: 'MESSAGE' | 'CALL'; id: number; callId: string | null; mine: boolean; text: string | null; at: string
  callStatus: CallStatus | null; video: boolean | null; seconds: number | null
  attachment: Attachment | null
}

export type Attachment = { id: string; name: string; mime: string; size: number }

export type Thread = { conversation: ConversationSummary; items: ThreadItem[] }
