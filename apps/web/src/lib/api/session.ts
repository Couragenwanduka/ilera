import type { Me } from './types'

// The JWT and who it belongs to, kept in localStorage like the old app.
export type Session = { token: string; me: Me }

const KEY = 'ilera.session'

export const readSession = (): Session | null => {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export const writeSession = (s: Session | null) => {
  if (s) localStorage.setItem(KEY, JSON.stringify(s))
  else localStorage.removeItem(KEY)
}

export const token = () => readSession()?.token ?? null
