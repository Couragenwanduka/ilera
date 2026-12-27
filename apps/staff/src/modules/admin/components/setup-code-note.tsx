import { Note } from '@/components/ui'
import { lagosDay, lagosTime } from '@/lib/format'
import type { SetupCode } from '../types'

// Shown once. The person types it with their staff number, then picks their own PIN.
const SetupCodeNote = ({ s, name }: { s: SetupCode; name: string }) => (
  <Note tone="safe">
    Give {name} their staff number <span className="font-mono font-semibold">{s.staffNumber}</span> and one-time code <span className="font-mono font-semibold">{s.code}</span>.
    It works until {lagosDay(s.expiresAt)} {lagosTime(s.expiresAt)}. They choose their own PIN with it. This code is not shown again.
  </Note>
)

export default SetupCodeNote
