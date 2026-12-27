import { Pill } from '@/components/ui'
import type { RestockStatus } from '../types'

const LABEL: Record<RestockStatus, [string, 'kola' | 'indigo' | 'alarm' | 'safe' | 'muted']> = {
  ASKED: ['Waiting for admin', 'kola'], APPROVED: ['Approved, on the way', 'indigo'], SENT_BACK: ['Sent back', 'alarm'], RECEIVED: ['Received', 'safe'], CANCELLED: ['Cancelled', 'muted'],
}

const RestockStatusPill = ({ s }: { s: RestockStatus }) => <Pill tone={LABEL[s][1]}>{LABEL[s][0]}</Pill>

export default RestockStatusPill
