import { Pill } from '@/components/ui'
import type { Priority, VisitStatus } from '../types'
import { lagosTime } from '@/lib/format'

// One wording for visit states everywhere on the clinic floor.
export const StatusPill = ({ status, priority, arrivedAt }: { status: VisitStatus; priority?: Priority; arrivedAt?: string | null }) => {
  if (priority === 'FIRST' && (status === 'WAITING' || status === 'READY')) return <Pill tone="alarm">! See first</Pill>
  switch (status) {
    case 'NOT_ARRIVED': return <Pill tone="muted">Not here yet</Pill>
    case 'MISSED': return <Pill tone="kola">Didn't come</Pill>
    case 'WAITING': return <Pill tone="safe">Arrived {arrivedAt ? lagosTime(arrivedAt) : ''}</Pill>
    case 'READY': return <Pill tone="safe">Vitals done</Pill>
    case 'WITH_DOCTOR': return <Pill tone="indigo">With doctor</Pill>
    case 'DONE': return <Pill tone="muted">Done</Pill>
    case 'LEFT': return <Pill tone="muted">Left</Pill>
  }
}

/** "! Penicillin" for each allergy, so it is never missed. */
export const AllergyPills = ({ allergies }: { allergies: string[] }) => (
  <>{allergies.map((a) => <Pill key={a} tone="alarm">! {a}</Pill>)}</>
)
