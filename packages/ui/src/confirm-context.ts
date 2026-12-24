import { createContext } from 'react'

export type Ask = {
  title: string
  body?: string
  yes: string
  no?: string
  tone?: 'normal' | 'alarm'
}

export const ConfirmContext = createContext<(ask: Ask) => Promise<boolean>>(async () => true)
