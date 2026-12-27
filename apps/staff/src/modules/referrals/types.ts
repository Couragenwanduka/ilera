import type { PatientSummary } from '@/modules/records'

export type ReferralStatus = 'SENT' | 'ACCEPTED' | 'BOOKED' | 'SEEN' | 'DECLINED' | 'CANCELLED'
export type Referral = {
  id: string; patient: PatientSummary; fromDoctor: string | null; fromDepartment: string | null; toDepartment: string; reason: string
  urgent: boolean; status: ReferralStatus; sentAt: string; answeredBy: string | null; answeredAt: string | null; declineReason: string | null
  appointmentId: string | null; appointmentDate: string | null; appointmentTime: string | null; letter: string | null; letterAt: string | null
}
export type ReferralBoard = { sent: Referral[]; incoming: Referral[] }
export type NewReferral = { patientId: string; department: string; reason: string; urgent: boolean }
export type Department = { id: string; name: string }
