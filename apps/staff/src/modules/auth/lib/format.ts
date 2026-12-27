import type { ApiRole, StaffLoginResponse } from '../types'
import { ApiError } from '@/lib/api'
import type { Role, Staff } from '@/lib/session'

const ROLE: Partial<Record<ApiRole, Role>> = {
  ROLE_DOCTOR: 'Doctor', ROLE_NURSE: 'Nurse', ROLE_PHARMACIST: 'Pharmacist', ROLE_CREW: 'Crew', ROLE_ADMIN: 'Admin', ROLE_LAB: 'Lab',
}

/** The staff app's idea of who is signed in, from the API's answer. */
export const staffFrom = (r: StaffLoginResponse): Staff => {
  const { firstName, lastName, staffNumber, unit } = r.staff
  const role = ROLE[r.role]
  // Any role the API adds later gets a plain message instead of a broken screen.
  if (!role) throw new ApiError('This staff app has no screens for your role yet.', 403)
  const title = role === 'Doctor' ? 'Dr ' : role === 'Nurse' ? 'Nurse ' : ''
  return {
    name: `${title}${firstName} ${lastName}`,
    short: role === 'Doctor' ? `Dr ${lastName}` : role === 'Nurse' ? `Nurse ${firstName}` : firstName,
    ini: `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase(),
    role, unit, id: staffNumber, token: r.token,
  }
}
