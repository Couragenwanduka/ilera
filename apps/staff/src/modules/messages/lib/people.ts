import type { Role } from '@/lib/session'

export const AVATAR_OF: Record<string, 'doctor' | 'nurse' | 'pharmacy' | 'patient'> = {
  DOCTOR: 'doctor', NURSE: 'nurse', PHARMACIST: 'pharmacy', PATIENT: 'patient', CREW: 'nurse', LAB: 'doctor',
}

export const MESSAGES_HOME: Record<Role, string> = { Doctor: '/messages', Nurse: '/nurse/messages', Pharmacist: '/pharmacy/messages', Admin: '/admin', Lab: '/lab', Crew: '/crew' }

export const callLength = (seconds: number | null) => {
  if (seconds == null) return ''
  const m = Math.floor(seconds / 60)
  return m > 0 ? `${m} min ${seconds % 60} s` : `${seconds} s`
}

export const CALL_LINE: Record<string, (mine: boolean, video: boolean) => string> = {
  RINGING: (mine, v) => (mine ? `Calling · ${v ? 'video' : 'voice'}` : `Incoming ${v ? 'video' : 'voice'} call`),
  LIVE: (_m, v) => `${v ? 'Video' : 'Voice'} call going on`,
  ENDED: (_m, v) => `${v ? 'Video' : 'Voice'} call`,
  MISSED: (mine, v) => (mine ? `No answer · ${v ? 'video' : 'voice'} call` : `Missed ${v ? 'video' : 'voice'} call`),
  DECLINED: (mine, v) => (mine ? `Declined · ${v ? 'video' : 'voice'} call` : `You declined a ${v ? 'video' : 'voice'} call`),
}
