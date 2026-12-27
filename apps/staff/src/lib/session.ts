import { useSyncExternalStore } from 'react'

// A shared ward computer: the session lives in this tab only and locks when idle.
const KEY = 'ilera.staff'
export type Role = 'Doctor' | 'Nurse' | 'Pharmacist' | 'Admin' | 'Lab' | 'Crew'
/** Roles that work at a desk computer, with the side menu. The crew use a phone in the van. */
export type DeskRole = Exclude<Role, 'Crew'>
/** id is the staff number. token is set only in live mode, from the API's staff sign-in. */
export type Staff = { name: string; short: string; ini: string; role: Role; unit: string; id: string; token?: string }
export const DEMO_DOCTOR: Staff = { name: 'Dr Adaeze Okafor', short: 'Dr Okafor', ini: 'AO', role: 'Doctor', unit: 'Cardiology', id: 'ENU-0412' }
export const DEMO_NURSE: Staff = { name: 'Nurse Funke Ade', short: 'Nurse Funke', ini: 'FA', role: 'Nurse', unit: 'Heart clinic', id: 'ENU-0233' }
export const DEMO_PHARMACIST: Staff = { name: 'Sani Garba', short: 'Sani', ini: 'SG', role: 'Pharmacist', unit: 'Pharmacist', id: 'ENU-0318' }
export const DEMO_ADMIN: Staff = { name: 'Toyin Bello', short: 'Toyin', ini: 'TB', role: 'Admin', unit: 'Operations', id: 'ENU-0101' }
export const DEMO_LAB: Staff = { name: 'Grace Obi', short: 'Grace', ini: 'GO', role: 'Lab', unit: 'Lab', id: 'ENU-0610' }
export const DEMO_CREW: Staff = { name: 'Chidi Eze', short: 'Chidi · AMB-2', ini: 'CE', role: 'Crew', unit: 'Ambulance crew', id: 'ENU-0527' }
export const DEMO_STAFF = [DEMO_DOCTOR, DEMO_NURSE, DEMO_PHARMACIST, DEMO_ADMIN, DEMO_LAB, DEMO_CREW]
/** Demo: each demo staff ID signs in as that person; any other ID is the doctor. */
export const demoStaffFor = (id: string) => DEMO_STAFF.find((s) => s.id === id.trim().toUpperCase()) ?? DEMO_DOCTOR
const HOME: Record<Role, string> = { Doctor: '/', Nurse: '/nurse', Pharmacist: '/pharmacy', Admin: '/admin', Lab: '/lab', Crew: '/crew' }
export const homeFor = (role: Role) => HOME[role]

const listeners = new Set<() => void>()
const read = () => sessionStorage.getItem(KEY)
let cached = read()

export const staffSession = {
  get: (): Staff | null => (cached ? (JSON.parse(cached) as Staff) : null),
  signIn: (s: Staff) => { sessionStorage.setItem(KEY, JSON.stringify(s)); cached = read(); listeners.forEach((l) => l()) },
  signOut: () => { sessionStorage.removeItem(KEY); cached = null; listeners.forEach((l) => l()) },
}

export const useStaff = () => {
  const raw = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => cached)
  return raw ? (JSON.parse(raw) as Staff) : null
}
