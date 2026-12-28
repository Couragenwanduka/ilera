import { Note } from '@/components/ui'
import { btn } from '@/components/styles'
import { usePhone } from '../hooks/use-records'

/**
 * Shows the full number for one call, as a link a phone can dial. Screens show only the last
 * digits; pressing this is in the audit log under the patient.
 */
const CallButton = ({ patientId, who = 'PATIENT', label }: { patientId: string; who?: 'PATIENT' | 'KIN'; label?: string }) => {
  const phone = usePhone()
  if (phone.data) {
    const dial = phone.data.phone.replace(/[^\d+]/g, '')
    return (
      <span className="flex flex-col gap-0.5 text-sm">
        <a className="font-mono font-semibold text-accent" href={`tel:${dial}`}>{phone.data.phone}</a>
        <span className="sub text-xs">{phone.data.name}{phone.data.relationship ? `, ${phone.data.relationship}` : ''}. Tap to call on a phone, or dial it on the desk phone.</span>
      </span>
    )
  }
  return (
    <span className="flex flex-col items-start gap-1">
      <button type="button" className={btn.small} disabled={phone.isPending} onClick={() => phone.mutate({ id: patientId, who })}>{label ?? (who === 'KIN' ? 'Call next of kin' : 'Call')}</button>
      {phone.isError && <Note tone="alarm">{phone.error.message}</Note>}
    </span>
  )
}

export default CallButton
