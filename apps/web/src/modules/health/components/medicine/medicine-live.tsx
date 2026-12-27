import { ErrorCard, Loading } from '@ilera/ui'
import { useState } from 'react'
import Screen from '@/components/screen'
import { Card, Label } from '@/components/section'
import { hhmm } from '@/lib/time'
import { useMarkDose, useMedicines, useSetTimes } from '../../hooks/use-health'
import type { MyMedicine } from '../../types'

const STATUS: Record<MyMedicine['status'], [string, string]> = {
  NEW: ['Sent to the pharmacy', 'bg-mist text-indigo'],
  PREPARING: ['Being prepared', 'bg-mist text-indigo'],
  READY: ['Ready to collect', 'bg-safe text-safe-ink'],
  COLLECTED: ['Collected', 'bg-white text-muted'],
}

// The times are the patient's own: Ìlera never reads them out of the doctor's directions.
const Times = ({ m }: { m: MyMedicine }) => {
  const set = useSetTimes()
  const [open, setOpen] = useState(false)
  const [times, setTimes] = useState<string[]>(m.today.map((d) => hhmm(d.time)))
  const [add, setAdd] = useState('08:00')
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-sm font-semibold text-indigo">
        {m.today.length ? `Reminders at ${m.today.map((d) => hhmm(d.time)).join(', ')} · change` : 'Set reminder times'}
      </button>
    )
  }
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-paper p-3">
      <span className="text-[13px] text-muted">Follow the directions above. Pick the times that suit you.</span>
      <div className="flex flex-wrap gap-2">
        {times.map((t) => (
          <button key={t} type="button" aria-label={`Remove ${t}`} onClick={() => setTimes(times.filter((x) => x !== t))} className="h-9 rounded-xl bg-white px-3 font-mono text-sm">{t} ✕</button>
        ))}
      </div>
      <div className="flex gap-2">
        <input type="time" aria-label="Add a time" value={add} onChange={(e) => setAdd(e.target.value)} className="h-10 flex-1 rounded-xl border-[1.5px] border-line bg-white px-3 font-mono" />
        <button type="button" disabled={!add || times.includes(add) || times.length >= 6} onClick={() => setTimes([...times, add].sort())} className="h-10 rounded-xl bg-mist px-3 text-sm font-semibold text-indigo disabled:text-muted">Add</button>
      </div>
      {set.isError && <p role="alert" className="m-0 text-sm text-alarm">{set.error.message}</p>}
      <div className="flex gap-2">
        <button type="button" disabled={set.isPending} onClick={() => set.mutate({ itemId: m.itemId, times }, { onSuccess: () => setOpen(false) })} className="h-10 flex-1 rounded-xl bg-indigo text-sm font-semibold text-white">{set.isPending ? 'Saving…' : 'Save times'}</button>
        <button type="button" onClick={() => { setTimes(m.today.map((d) => hhmm(d.time))); setOpen(false) }} className="h-10 rounded-xl px-3 text-sm font-semibold text-muted">Cancel</button>
      </div>
    </div>
  )
}

const MedicineLive = () => {
  const meds = useMedicines()
  const mark = useMarkDose()

  if (meds.isPending) return <Screen title="Medicine" back="/"><Loading label="Loading your medicines" /></Screen>
  if (meds.isError) return <Screen title="Medicine" back="/"><ErrorCard title="We could not load your medicines." body={meds.error.message} /></Screen>
  const d = meds.data
  const doses = d.medicines.flatMap((m) => m.today.map((t) => ({ m, t }))).sort((a, b) => a.t.time.localeCompare(b.t.time))

  return (
    <Screen title="Medicine" back="/">
      {d.medicines.length === 0 ? (
        <section className="flex flex-col gap-1 rounded-3xl bg-white p-5">
          <span className="font-display text-xl font-bold">No medicines yet</span>
          <span className="text-sm text-muted">When a doctor prescribes something, it shows here.</span>
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-1 rounded-3xl bg-indigo p-5 text-white">
            <span className="text-[13px] text-soft">Today</span>
            <span className="font-display text-2xl font-bold">{d.total ? `${d.taken} of ${d.total} taken` : 'No reminder times set'}</span>
          </section>

          {doses.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {doses.map(({ m, t }) => (
                <li key={`${m.itemId}-${t.time}`} className="flex items-center gap-3 rounded-3xl bg-white p-4">
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold">{m.name} {m.strength}</span>
                    <span className="text-[13px] text-muted"><span className="font-mono">{hhmm(t.time)}</span> · {m.directions}</span>
                  </span>
                  <button type="button" aria-pressed={t.taken} aria-label={`${t.taken ? 'Taken' : 'Mark taken'}: ${m.name} at ${hhmm(t.time)}`}
                    disabled={mark.isPending} onClick={() => mark.mutate({ itemId: m.itemId, time: hhmm(t.time), taken: !t.taken })}
                    className={`h-11 flex-none rounded-xl px-3.5 text-sm font-semibold ${t.taken ? 'bg-mist text-indigo' : 'bg-indigo text-white'}`}>
                    {t.taken ? '✓ Taken' : 'Mark taken'}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {mark.isError && <p role="alert" className="m-0 rounded-2xl bg-alarm-soft px-4 py-3 text-sm"><span className="font-bold text-alarm">! </span>{mark.error.message}</p>}

          <Label>Your medicines</Label>
          {d.medicines.map((m) => (
            <Card key={m.itemId}>
              <span className="flex items-start justify-between gap-2">
                <span className="text-[15px] font-semibold">{m.name} {m.strength} <span className="font-normal text-muted">· {m.form}</span></span>
                <span className={`flex-none rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[m.status][1]}`}>{STATUS[m.status][0]}</span>
              </span>
              <span className="text-[15px]">{m.directions}</span>
              <span className="text-[13px] text-muted">{m.quantity} · {m.doctor ?? 'Your doctor'} · <span className="font-mono">{m.prescription}</span></span>
              <Times m={m} />
            </Card>
          ))}
        </>
      )}

      <p className="m-0 rounded-2xl bg-amber px-4 py-3 text-sm text-amber-ink">
        Feeling unwell after a dose? {d.pharmacyLine
          ? <>Call the pharmacy on <a href={`tel:${d.pharmacyLine.replace(/\s/g, '')}`} className="font-semibold text-amber-ink">{d.pharmacyLine}</a>.</>
          : 'Ask at the pharmacy window.'} Don't stop a medicine without asking your doctor.
      </p>
    </Screen>
  )
}

export default MedicineLive
