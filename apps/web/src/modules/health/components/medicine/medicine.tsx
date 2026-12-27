import Screen from '@/components/screen'
import { API_MODE } from '@/lib/config'
import MedicineLive from './medicine-live'
import { Card, Label } from '@/components/section'
import { useDemo, updateDemo } from '@/lib/demo/store'
import { DOSES, HOSPITAL, REFILL } from '@/lib/demo/world'
import { lagosToday } from '@/lib/time'

const MedicineDemo = () => {
  const { taken } = useDemo()
  const today = lagosToday()
  const isTaken = (id: string) => taken[id] === today
  const done = DOSES.filter((d) => isTaken(d.id)).length
  const toggle = (id: string) => {
    const next = { ...taken }
    if (isTaken(id)) delete next[id]
    else next[id] = today
    updateDemo({ taken: next })
  }

  return (
    <Screen title="Medicine" back="/" right={<span className="rounded-full bg-safe px-2.5 py-1 text-xs font-semibold text-safe-ink">SMS on</span>}>
      <section className="flex flex-col gap-2 rounded-3xl bg-indigo p-5 text-white">
        <span className="flex flex-col">
          <span className="text-[13px] text-soft">Today</span>
          <span className="font-display text-2xl font-bold">{done} of {DOSES.length} taken</span>
        </span>
        <span className="self-start rounded-full bg-white/15 px-3 py-1 text-xs">{REFILL.streak} days in a row, on time</span>
      </section>

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {DOSES.map((d) => {
          const on = isTaken(d.id)
          return (
            <li key={d.id} className="flex items-center gap-3 rounded-3xl bg-white p-4">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold">{d.name}</span>
                <span className="text-[13px] text-muted"><span className="font-mono">{d.time}</span> · {d.how}</span>
              </span>
              <button type="button" aria-pressed={on} aria-label={`${on ? 'Taken' : 'Mark taken'}: ${d.name}`} onClick={() => toggle(d.id)}
                className={`h-11 flex-none rounded-xl px-3.5 text-sm font-semibold ${on ? 'bg-mist text-indigo' : 'bg-indigo text-white'}`}>
                {on ? '✓ Taken' : 'Mark taken'}
              </button>
            </li>
          )
        })}
      </ul>

      <Label>Refill</Label>
      <Card>
        <span className="flex items-center justify-between">
          <span className="text-[15px] font-semibold">Refill, {REFILL.days} days</span>
          <span className="rounded-full bg-safe px-2.5 py-1 text-xs font-semibold text-safe-ink">Paid · ready to collect</span>
        </span>
        <span className="text-[13px] text-muted">{REFILL.where} · <span className="font-mono">{REFILL.rx}</span></span>
        <span className="text-[13px] text-muted">{REFILL.paid}</span>
      </Card>

      <p className="m-0 rounded-2xl bg-amber px-4 py-3 text-sm text-amber-ink">
        Feeling unwell after a dose? Call the pharmacy on <a href={`tel:${HOSPITAL.pharmacyLine.replace(/\s/g, '')}`} className="font-semibold text-amber-ink">{HOSPITAL.pharmacyLine}</a>. Don't stop a medicine without asking your doctor.
      </p>
    </Screen>
  )
}

const MedicinePage = () => (API_MODE === 'live' ? <MedicineLive /> : <MedicineDemo />)

export default MedicinePage
