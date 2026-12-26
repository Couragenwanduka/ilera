import type { RxStatus } from '../types'

type Tone = 'alarm' | 'kola' | 'safe' | 'muted' | 'indigo'

export const RX_STATUS: Record<RxStatus, { text: string; tone: Tone }> = {
  NEW: { text: 'Sent to the pharmacy', tone: 'muted' },
  PREPARING: { text: 'Being prepared', tone: 'indigo' },
  READY: { text: 'Ready to collect', tone: 'safe' },
  COLLECTED: { text: '✓ Collected', tone: 'safe' },
  CANCELLED: { text: 'Cancelled', tone: 'muted' },
}
