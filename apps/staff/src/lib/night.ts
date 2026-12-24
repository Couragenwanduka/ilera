import { useSyncExternalStore } from 'react'

// Night Shift: a darker screen for night wards. Remembered on this computer.
const KEY = 'ilera.staff.night'
const listeners = new Set<() => void>()
export const useNight = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => localStorage.getItem(KEY) === '1')
export const toggleNight = () => {
  localStorage.setItem(KEY, localStorage.getItem(KEY) === '1' ? '0' : '1')
  listeners.forEach((l) => l())
}
