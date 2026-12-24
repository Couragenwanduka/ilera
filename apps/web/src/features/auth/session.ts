import { useSyncExternalStore } from 'react'
import { readSession, writeSession, type Session } from '../../lib/api/session'

// A tiny store so every screen sees sign-in and sign-out at once.
let current = readSession()
const listeners = new Set<() => void>()

export const setSession = (s: Session | null) => {
  current = s
  writeSession(s)
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useSession = () => useSyncExternalStore(subscribe, () => current)
