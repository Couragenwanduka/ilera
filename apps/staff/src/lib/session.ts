import { useSyncExternalStore } from 'react'

// A shared ward computer: the session lives in this tab only and locks when idle.
const KEY = 'ilera.staff'
export type Staff = { name: string; short: string; ini: string; role: 'Doctor'; unit: string; id: string }
export const DEMO_DOCTOR: Staff = { name: 'Dr Adaeze Okafor', short: 'Dr Okafor', ini: 'AO', role: 'Doctor', unit: 'Cardiology', id: 'ENU-0412' }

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
