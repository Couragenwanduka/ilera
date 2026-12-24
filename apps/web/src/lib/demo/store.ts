import { useSyncExternalStore } from 'react'

// What the person did on the demo-only screens (paid, doses taken), kept in
// this browser so it survives a reload. Booking has its own store in lib/api/demo.
type DemoState = {
  paid: boolean
  paidAt?: string
  taken: Record<string, string> // dose id -> YYYY-MM-DD it was taken
  familyAdded: boolean
  freshAccount: boolean // show the new-account empty screens
  offline: boolean // pretend the phone has no internet
}

const KEY = 'ilera.demo.state'
const initial: DemoState = { paid: false, taken: {}, familyAdded: true, freshAccount: false, offline: false }

const read = (): DemoState => {
  try { return { ...initial, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DemoState>) } } catch { return initial }
}

let state = read()
const listeners = new Set<() => void>()

export const updateDemo = (patch: Partial<DemoState>) => {
  state = { ...state, ...patch }
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export const useDemo = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
