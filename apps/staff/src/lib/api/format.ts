import { naira } from '@ilera/ui'
import { ApiError, type ApiRole, type Flag, type OrderStatus, type PatientSummary, type RxStatus, type CheckKey, type StaffLoginResponse } from './types'
import type { Role, Staff } from '../session'

const ROLE: Partial<Record<ApiRole, Role>> = {
  ROLE_DOCTOR: 'Doctor', ROLE_NURSE: 'Nurse', ROLE_PHARMACIST: 'Pharmacist', ROLE_CREW: 'Crew', ROLE_ADMIN: 'Admin',
}

/** The staff app's idea of who is signed in, from the API's answer. */
export const staffFrom = (r: StaffLoginResponse): Staff => {
  const { firstName, lastName, staffNumber, unit } = r.staff
  const role = ROLE[r.role]
  // Lab staff report results through the API; the staff app has no lab screens yet.
  if (!role) throw new ApiError('This staff app has no screens for your role yet.', 403)
  const title = role === 'Doctor' ? 'Dr ' : role === 'Nurse' ? 'Nurse ' : ''
  return {
    name: `${title}${firstName} ${lastName}`,
    short: role === 'Doctor' ? `Dr ${lastName}` : role === 'Nurse' ? `Nurse ${firstName}` : firstName,
    ini: `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase(),
    role, unit, id: staffNumber, token: r.token,
  }
}

export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

const SEX: Record<PatientSummary['gender'], string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other', UNKNOWN: 'Not recorded' }

/** "29 · Male · PT-01177" */
export const patientLine = (p: PatientSummary) => [p.age == null ? null : String(p.age), SEX[p.gender]].filter(Boolean).join(' · ')

/** "10:41" in Lagos time from an ISO timestamp. */
export const lagosTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

/** Whole minutes since an ISO timestamp. */
export const minutesSince = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))

/** "9 Dec" in Lagos time. */
export const lagosDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'short' }).format(new Date(iso))

/** "Mon 28 Dec" for a plain date such as 2026-12-28. */
export const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00Z`))

type Tone = 'alarm' | 'kola' | 'safe' | 'muted' | 'indigo'

export const FLAG: Record<Flag, { text: string; tone: Tone }> = {
  NORMAL: { text: 'Normal', tone: 'safe' },
  HIGH: { text: '↑ High', tone: 'kola' },
  LOW: { text: '↓ Low', tone: 'kola' },
  ABNORMAL: { text: 'Not normal', tone: 'kola' },
  CRITICAL: { text: '! Critical', tone: 'alarm' },
}

export const ORDER_STATUS: Record<OrderStatus, { text: string; tone: Tone }> = {
  ORDERED: { text: 'Waiting for sample', tone: 'muted' },
  COLLECTED: { text: 'Sample taken', tone: 'indigo' },
  RESULTED: { text: 'Result in · review it', tone: 'kola' },
  SIGNED: { text: '✓ Signed', tone: 'safe' },
  CANCELLED: { text: 'Cancelled', tone: 'muted' },
}

export const RX_STATUS: Record<RxStatus, { text: string; tone: Tone }> = {
  NEW: { text: 'Sent to the pharmacy', tone: 'muted' },
  PREPARING: { text: 'Being prepared', tone: 'indigo' },
  READY: { text: 'Ready to collect', tone: 'safe' },
  COLLECTED: { text: '✓ Collected', tone: 'safe' },
  CANCELLED: { text: 'Cancelled', tone: 'muted' },
}

/** Whole days since, in Lagos. 0 for today. */
export const daysSince = (iso: string) => {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(d)
  return Math.round((Date.parse(day(new Date())) - Date.parse(day(new Date(iso)))) / 86_400_000)
}

/** "1991-04-03" → "03 · 04 · 1991", as the window reads it back. */
export const birthDate = (iso: string) => iso.split('-').reverse().join(' · ')

export const CHECKS: Array<[CheckKey, string]> = [
  ['CONSENT', 'Consent signed'], ['FASTING', 'Nothing to eat since midnight'], ['BLOOD', 'Blood group and match'],
  ['ALLERGY_BAND', 'Allergy band on'], ['ANAESTHETIST', 'Anaesthetist has seen them'], ['SITE_MARKED', 'Site marked'],
]

/** "Mon 28 Dec" in Lagos. */
export const lagosWeekday = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(iso))

/** Hours since midnight in Lagos, e.g. 14.5 for 14:30. */
export const lagosHour = (iso: string) => {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso)).split(':').map(Number)
  return h + m / 60
}

/** Money from the API is in kobo. */
export const kobo = (k: number) => naira(k / 100)

export const CHARGE_KIND: Record<import('./types').ChargeKind, string> = {
  VISIT: 'Clinic visits', LAB: 'Lab tests', MEDICINE: 'Medicines', BED_NIGHT: 'Ward beds', THEATRE_HOUR: 'Theatre',
}

export const PAY_METHOD: Record<import('./types').PayMethod, string> = {
  CASH: 'Cash', CARD_AT_DESK: 'Card at the desk', TRANSFER_AT_DESK: 'Transfer at the desk', PAYSTACK: 'Paystack (online)',
}

export const JOB_STATUS: Record<import('./types').JobStatus, string> = {
  NEW: 'Waiting for a van', DISPATCHED: 'Van on the way', ON_SCENE: 'Crew with the patient', TRANSPORTING: 'Coming in',
  AT_HOSPITAL: 'At the door', CLOSED: 'Handed over', CANCELLED: 'Cancelled', PASSED_ON: 'Passed on',
}

export const VAN_STATE: Record<import('./types').VanState, string> = {
  AVAILABLE: 'Free', ON_JOB: 'On a job', CLEANING: 'Being cleaned', OFF_ROAD: 'Off the road',
}

/** Whole minutes from one instant to another (or to now). */
export const minutesBetween = (from: string, to?: string | null) =>
  Math.max(0, Math.floor(((to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime()) / 60_000))
