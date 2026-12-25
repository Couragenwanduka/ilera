import type { ApiRole, PatientSummary, StaffLoginResponse } from './types'
import type { Role, Staff } from '../session'

const ROLE: Record<ApiRole, Role> = {
  ROLE_DOCTOR: 'Doctor', ROLE_NURSE: 'Nurse', ROLE_PHARMACIST: 'Pharmacist', ROLE_CREW: 'Crew', ROLE_ADMIN: 'Admin',
}

/** The staff app's idea of who is signed in, from the API's answer. */
export const staffFrom = (r: StaffLoginResponse): Staff => {
  const { firstName, lastName, staffNumber, unit } = r.staff
  const role = ROLE[r.role]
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
