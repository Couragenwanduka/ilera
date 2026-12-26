import type { Flag, OrderStatus } from '../types'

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
