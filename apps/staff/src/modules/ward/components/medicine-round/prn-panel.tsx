import { useState } from 'react'
import { Check, Note, Panel, Title } from '@/components/ui'
import { inputCls } from '@/components/styles'
import { lagosTime } from '@/lib/format'
import { useGivePrn, usePrn } from '../../hooks/use-ward'
import type { PrnLine } from '../../types'

const PrnRow = ({ p }: { p: PrnLine }) => {
  const give = useGivePrn()
  const [band, setBand] = useState(false)
  const [reason, setReason] = useState('')
  const waiting = !!p.nextFrom
  return (
    <li className="flex flex-col gap-2.5 rounded-2xl bg-desk p-3.5">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="sub text-sm font-semibold">{p.bed}</span><span className="font-semibold">{p.patient.name}</span>
        {p.patient.allergies.length > 0 && <span className="text-sm font-semibold text-alarm">! allergic to {p.patient.allergies.join(', ')}</span>}
      </p>
      <p className="text-[15px]"><span className="font-semibold">{p.medicine}</span> · <span className="font-mono">{p.dose}</span> · {p.route}{p.why ? ` · for ${p.why}` : ''}</p>
      <p className="sub text-sm">
        Doctor's order: at least {p.everyHours} {p.everyHours === 1 ? 'hour' : 'hours'} apart, at most {p.maxADay} in 24 hours.
        {' '}{p.givenLast24h} given in the last 24 hours{p.lastGivenAt ? `, last at ${lagosTime(p.lastGivenAt)}${p.lastGivenBy ? ` by ${p.lastGivenBy}` : ''}${p.lastReason ? ` (${p.lastReason})` : ''}` : ''}.
      </p>
      {p.checkFirst && <Note tone="kola"><span className="font-bold">! </span>{p.checkFirst}</Note>}
      {waiting ? (
        <p className="text-sm font-semibold" role="status">Next one from {lagosTime(p.nextFrom!)}. Ask the doctor if it is needed sooner.</p>
      ) : (
        <form className="flex flex-wrap items-center gap-3" onSubmit={(e) => {
          e.preventDefault()
          give.mutate({ orderId: p.orderId, reason: reason.trim(), bandChecked: true }, { onSuccess: () => { setReason(''); setBand(false) } })
        }}>
          <input aria-label={`What ${p.medicine} is given for now`} placeholder="Given for, e.g. pain 6 out of 10" maxLength={300}
            className={`${inputCls} min-w-48 flex-1`} value={reason} onChange={(e) => setReason(e.target.value)} />
          <Check on={band} onChange={setBand} label="Wristband checked" />
          <button disabled={!band || !reason.trim() || give.isPending} className="h-11 rounded-xl bg-accent px-4 text-sm font-semibold text-white disabled:bg-mist disabled:text-muted">Given</button>
        </form>
      )}
      {give.isError && <p role="alert" className="text-sm text-alarm">! {give.error.message}</p>}
    </li>
  )
}

// The ward's "as needed" medicines. Each is given within the doctor's own gap and daily most.
const PrnPanel = ({ wardId }: { wardId: string | null }) => {
  const prn = usePrn(wardId)
  if (!prn.data?.length) return null
  return (
    <Panel label="As needed">
      <Title>As needed</Title>
      <ul className="flex flex-col gap-2">{prn.data.map((p) => <PrnRow key={p.orderId} p={p} />)}</ul>
    </Panel>
  )
}

export default PrnPanel
