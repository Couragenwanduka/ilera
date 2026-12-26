import { ErrorCard, Loading, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel } from '@/components/ui'
import BedOutlook from './bed-outlook'
import { useGiveBed, useWaitingForBeds, useWards } from '../../hooks/use-ward'
import { lagosTime } from '@/lib/format'
import { patientLine } from '@/modules/records'

// Every ward, and who is waiting for a bed. The bed manager gives the bed. Real data.
const BedsLive = () => {
  const confirm = useConfirm()
  const wards = useWards()
  const waiting = useWaitingForBeds()
  const give = useGiveBed()
  const [picked, setPicked] = useState<string | null>(null)
  const [bed, setBed] = useState<Record<string, string>>({})
  const [given, setGiven] = useState<string | null>(null)

  if (wards.isPending || waiting.isPending) return <Loading label="Loading beds" />
  if (wards.isError) return <ErrorCard title="We could not load the wards." body={wards.error.message} />
  if (waiting.isError) return <ErrorCard title="We could not load who is waiting." body={waiting.error.message} />
  const r = waiting.data.find((x) => x.id === picked) ?? waiting.data[0]
  const chosen = r ? bed[r.id] ?? r.freeBeds[0]?.id : undefined
  const chosenLabel = r?.freeBeds.find((b) => b.id === chosen)?.label

  return (
    <>
      <PageHead kicker="Every ward, and who is waiting for a bed" title="Beds" />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {wards.data.map((w) => {
          const full = w.free <= 0
          return (
            <li key={w.id} className={`flex flex-col gap-1.5 rounded-2xl p-4 ${full ? 'bg-[#15172A] text-white' : w.free <= 1 ? 'bg-[#FFF3E8] text-[#5C2507]' : 'panel'}`}>
              <span className="text-sm font-semibold">{w.name}</span>
              <span className="font-display text-2xl font-bold">{full ? 'Full' : `${w.free} free`}</span>
              <span className={`h-1.5 rounded-full ${full ? 'bg-white/20' : 'bg-mist'}`}><span className={`block h-full rounded-full ${full ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(w.occupied / Math.max(w.beds, 1)) * 100}%` }} /></span>
              <span className="text-xs opacity-80">{w.occupied} of {w.beds} in use{w.cleaning ? ` · ${w.cleaning} cleaning` : ''}</span>
            </li>
          )
        })}
      </ul>
      {given && <p role="status" className="rounded-xl bg-safe px-3.5 py-2.5 text-sm font-semibold text-[#1E6B43]">✓ {given}. The ward nurse sees the patient, the reason and the care plan.</p>}
      <Panel label="Waiting for a bed">
        {waiting.data.length === 0 ? <p className="sub text-sm">Nobody is waiting for a bed.</p> : r && (
          <>
            <div role="tablist" aria-label="Waiting for a bed" className="flex flex-wrap gap-2">
              {waiting.data.map((x) => (
                <button key={x.id} role="tab" type="button" aria-selected={r.id === x.id} onClick={() => { setPicked(x.id); give.reset() }}
                  className={`flex flex-col rounded-xl px-3.5 py-2 text-left ${r.id === x.id ? 'bg-accent text-white' : 'border border-line bg-white'}`}>
                  <span className="font-semibold">{x.patient.name}</span><span className="text-xs opacity-80">{x.requestedBy} · {lagosTime(x.requestedAt)}</span>
                </button>
              ))}
            </div>
            <p className="sub text-sm">{patientLine(r.patient)} · <span className="font-mono">{r.patient.hospitalNumber}</span></p>
            <p className="text-[15px]">{r.reason}</p>
            {r.carePlan.length > 0 && <ul className="flex flex-wrap gap-1.5">{r.carePlan.map((c) => <li key={c} className="chip rounded-lg px-2 py-0.5 text-sm">{c}</li>)}</ul>}
            <p className="text-sm font-semibold">Free beds on {r.ward}</p>
            {r.freeBeds.length === 0 ? <Note tone="kola">No free bed on {r.ward} yet. Beds show here as soon as a nurse marks one clean.</Note> : (
              <div role="radiogroup" aria-label="Free beds" className="flex flex-wrap gap-2">
                {r.freeBeds.map((b) => (
                  <button key={b.id} type="button" role="radio" aria-checked={chosen === b.id} onClick={() => setBed({ ...bed, [r.id]: b.id })}
                    className={`h-10 rounded-xl px-3.5 font-mono text-sm ${chosen === b.id ? 'bg-accent text-white' : 'border border-line bg-white'}`}>{b.label}</button>
                ))}
              </div>
            )}
            {give.isError && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{give.error.message}</p>}
            <button type="button" className={btn.primary} disabled={!chosen || give.isPending}
              onClick={async () => {
                if (!chosen) return
                if (await confirm({ title: `Give ${chosenLabel} to ${r.patient.name}?`, body: `On ${r.ward}. The ward nurse gets the care plan.`, yes: 'Give the bed' })) {
                  give.mutate({ id: r.id, bedId: chosen }, { onSuccess: (a) => { setGiven(`${a.bed} on ${a.ward} given to ${a.patient.name}`); setPicked(null) } })
                }
              }}>
              {give.isPending ? 'Saving…' : chosenLabel ? `Give ${chosenLabel}` : 'No bed to give'}
            </button>
          </>
        )}
      </Panel>
      <BedOutlook />
    </>
  )
}

export default BedsLive
