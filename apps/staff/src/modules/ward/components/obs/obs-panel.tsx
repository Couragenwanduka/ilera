import { ErrorCard, Loading } from '@ilera/ui'
import { Fragment, useState } from 'react'
import { btn, inputCls } from '@/components/styles'
import { Note, Title } from '@/components/ui'
import { lagosDay, lagosTime, daysSince } from '@/lib/format'
import { AllergyPills, type Consciousness, type NewReading, News2Card, News2Pill, type Reading } from '@/modules/visits'
import { patientLine } from '@/modules/records'
import { useObs, useRecordObs, useSetObsEvery } from '../../hooks/use-ward'
import { OBS_EVERY, type HandoverPatient, type Obs, type Stay } from '../../types'

type Key = 'bp' | 'pulse' | 'temp' | 'ox' | 'breath'
const FIELDS: Array<{ key: Key; label: string; unit: string; placeholder: string }> = [
  { key: 'bp', label: 'Blood pressure', unit: 'mmHg', placeholder: '120/80' },
  { key: 'pulse', label: 'Pulse', unit: 'per min', placeholder: 'Add it' },
  { key: 'temp', label: 'Temperature', unit: '°C', placeholder: 'Add it' },
  { key: 'ox', label: 'Oxygen', unit: '%', placeholder: 'Add it' },
  { key: 'breath', label: 'Breathing', unit: 'per min', placeholder: 'Add it' },
]
const ALERTNESS: Array<[Consciousness, string]> = [
  ['ALERT', 'Alert'], ['NEW_CONFUSION', 'New confusion'], ['VOICE', 'Responds to voice'], ['PAIN', 'Responds to pain'], ['UNRESPONSIVE', 'Unresponsive'],
]
const ALERT_WORD = Object.fromEntries(ALERTNESS) as Record<Consciousness, string>
const EMPTY: Record<Key, string> = { bp: '', pulse: '', temp: '', ox: '', breath: '' }
const NO_EXTRA = { weight: '', note: '' }

/** The typed values as a reading, or what is wrong with them. */
const toReading = (v: Record<Key, string>, onOxygen: boolean | undefined, consciousness: Consciousness | undefined, extra: typeof NO_EXTRA): NewReading | string => {
  const r: NewReading = { send: true, onOxygen, consciousness }
  if (extra.weight.trim()) {
    const kg = Number(extra.weight.trim().replace(',', '.'))
    if (Number.isNaN(kg) || kg < 0.5 || kg > 400) return 'Weight should be a number of kilograms, like 71.5.'
    r.weightKg = kg
  }
  if (v.bp.trim()) {
    const m = v.bp.trim().match(/^(\d{2,3})\s*\/\s*(\d{2,3})$/)
    if (!m) return 'Write blood pressure as two numbers, like 122/78.'
    r.systolic = Number(m[1]); r.diastolic = Number(m[2])
  }
  const read = (s: string, label: string, whole: boolean): number | undefined | string => {
    if (!s.trim()) return undefined
    const x = Number(s.trim().replace(',', '.'))
    return Number.isNaN(x) || (whole && !Number.isInteger(x)) ? `${label} should be ${whole ? 'a whole number' : 'a number'}.` : x
  }
  const parts: Array<[keyof NewReading, string, string, boolean]> = [
    ['pulse', v.pulse, 'Pulse', true], ['temperature', v.temp, 'Temperature', false], ['spo2', v.ox, 'Oxygen', true], ['respRate', v.breath, 'Breathing', true],
  ]
  for (const [field, s, label, whole] of parts) {
    const x = read(s, label, whole)
    if (typeof x === 'string') return x
    if (x !== undefined) Object.assign(r, { [field]: x })
  }
  if (Object.keys(r).filter((k) => r[k as keyof NewReading] !== undefined && k !== 'send').length === 0) return 'Add at least one reading.'
  if (extra.note.trim()) r.note = extra.note.trim()
  return r
}

/** The NEWS2 card shows a reading; ward obs carry the same numbers. */
const asReading = (o: Obs, previous: Obs | undefined): Reading => ({
  systolic: o.systolic, diastolic: o.diastolic, pulse: o.pulse, temperature: o.temperature, spo2: o.spo2, respRate: o.respRate,
  onOxygen: o.onOxygen, consciousness: o.consciousness, weightKg: o.weightKg, note: o.note, sent: true, recordedAt: o.at, recordedBy: o.recordedBy,
  news2: o.news2, previousScore: previous?.news2.score ?? null,
})

const when = (iso: string) => `${daysSince(iso) > 0 ? `${lagosDay(iso)} ` : ''}${lagosTime(iso)}`
const isPast = (iso: string) => new Date(iso).getTime() < Date.now()
const dash = (x: number | string | null) => (x == null ? '–' : String(x))

// One patient's obs on the ward: take a new set, see the NEWS2 score the API works out, look back.
const ObsPanel = ({ stay, bed, plan }: { stay: Stay; bed: string; plan: HandoverPatient | undefined }) => {
  const obs = useObs(stay.admissionId)
  const record = useRecordObs()
  const every = useSetObsEvery()
  const [vals, setVals] = useState(EMPTY)
  const [extra, setExtra] = useState(NO_EXTRA)
  const [onOxygen, setOnOxygen] = useState<boolean | undefined>(undefined)
  const [alertness, setAlertness] = useState<Consciousness | undefined>(undefined)
  const [problem, setProblem] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const p = stay.patient
  const list = obs.data ?? []
  const last = list[0]
  const n = last?.news2
  const tellDoctor = justSaved && n && (n.band === 'MEDIUM' || n.band === 'HIGH')

  const save = () => {
    const reading = toReading(vals, onOxygen, alertness, extra)
    if (typeof reading === 'string') { setProblem(reading); return }
    setProblem(null)
    record.mutate({ admissionId: stay.admissionId, reading }, {
      onSuccess: () => { setVals(EMPTY); setExtra(NO_EXTRA); setOnOxygen(undefined); setAlertness(undefined); setJustSaved(true) },
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="sub text-sm">{bed} · day {stay.day} · {stay.doctor}</p>
        <p className="font-display text-2xl font-bold">{p.name}</p>
        <p className="sub text-sm">{patientLine(p)} · <span className="font-mono">{p.hospitalNumber}</span></p>
        <AllergyPills allergies={p.allergies} />
      </div>

      {tellDoctor && (
        <Note tone="alarm"><span className="font-bold">! </span>NEWS2 {n.complete ? n.score : `≥ ${n.score}`}: tell {stay.doctor} now, in person or by phone. Saving the obs does not alert them.</Note>
      )}
      {obs.isPending && <Loading label="Loading obs" />}
      {obs.isError && <ErrorCard title="We could not load the obs." body={obs.error.message} />}
      {last && <News2Card reading={asReading(last, list[1])} />}
      {last && <p className="sub text-[13px]">Last obs {when(last.at)}{last.recordedBy ? ` by ${last.recordedBy}` : ''}</p>}
      {obs.data && list.length === 0 && <p className="sub text-sm">No obs on this stay yet.</p>}

      <div className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5">
        <label className="flex flex-wrap items-center gap-2 text-[13px] font-semibold">How often obs are due
          <select className={`${inputCls} max-w-[200px]`} value={plan?.obsEveryHours ?? ''} disabled={every.isPending || !plan}
            onChange={(e) => every.mutate({ admissionId: stay.admissionId, everyHours: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Not set</option>
            {OBS_EVERY.map((h) => <option key={h} value={h}>Every {h} {h === 1 ? 'hour' : 'hours'}</option>)}
          </select>
        </label>
        <p className="sub text-[13px]">
          {plan?.obsEveryHours && plan.obsDueAt
            ? `${isPast(plan.obsDueAt) ? 'Overdue since' : 'Next set due'} ${when(plan.obsDueAt)}${plan.obsEverySetBy ? ` · set by ${plan.obsEverySetBy}` : ''}.`
            : 'Their doctor or nurse decides how often. Ìlera only works out when the next set is due.'}
        </p>
        {every.isError && <p role="alert" className="text-sm text-[#8A3F0E]"><span className="font-bold">! </span>{every.error.message}</p>}
      </div>

      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); save() }}>
        <Title>Take obs</Title>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIELDS.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 rounded-2xl bg-desk p-3.5">
              <span className="text-[13px] font-semibold">{f.label}</span>
              <span className="flex items-baseline gap-2">
                <input className={`${inputCls} font-mono text-lg`} inputMode="decimal" value={vals[f.key]} placeholder={f.placeholder}
                  onChange={(e) => { setVals({ ...vals, [f.key]: e.target.value }); setJustSaved(false) }} />
                <span className="sub text-xs whitespace-nowrap">{f.unit}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <fieldset className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5">
            <legend className="float-left mb-1 text-[13px] font-semibold">Breathing air or oxygen?</legend>
            <span className="flex gap-2">
              {([[false, 'Air'], [true, 'On oxygen']] as const).map(([v, label]) => (
                <button key={label} type="button" aria-pressed={onOxygen === v} onClick={() => { setOnOxygen(v); setJustSaved(false) }}
                  className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold ${onOxygen === v ? 'bg-teal text-white' : 'bg-white'}`}>{label}</button>
              ))}
            </span>
          </fieldset>
          <label className="flex flex-col gap-1.5 rounded-2xl bg-desk p-3.5 text-[13px] font-semibold">Alertness
            <select className={inputCls} value={alertness ?? ''} onChange={(e) => { setAlertness((e.target.value || undefined) as Consciousness | undefined); setJustSaved(false) }}>
              <option value="">Choose</option>
              {ALERTNESS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
          <label className="flex flex-col gap-1 rounded-2xl bg-desk p-3.5">
            <span className="text-[13px] font-semibold">Weight <span className="sub font-normal">if taken</span></span>
            <span className="flex items-baseline gap-2">
              <input className={`${inputCls} font-mono text-lg`} inputMode="decimal" value={extra.weight} placeholder="Add it"
                onChange={(e) => { setExtra({ ...extra, weight: e.target.value }); setJustSaved(false) }} />
              <span className="sub text-xs">kg</span>
            </span>
          </label>
          <label className="flex flex-col gap-1 rounded-2xl bg-desk p-3.5">
            <span className="text-[13px] font-semibold">Note <span className="sub font-normal">optional</span></span>
            <textarea rows={2} maxLength={2000} className={inputCls} value={extra.note} placeholder="e.g. Ate breakfast, says the pain is less"
              onChange={(e) => { setExtra({ ...extra, note: e.target.value }); setJustSaved(false) }} />
          </label>
        </div>
        {(problem || record.isError) && <p role="alert" className="rounded-xl bg-[#FCE9DC] px-3.5 py-2.5 text-sm text-[#6B300A]"><span className="font-bold">! </span>{problem ?? record.error?.message} Nothing was saved; what you typed is kept.</p>}
        <button type="submit" className={btn.primary} disabled={record.isPending}>{record.isPending ? 'Saving…' : 'Save obs'}</button>
      </form>

      {list.length > 0 && (
        <>
          <Title>Earlier obs on this stay</Title>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="sub text-xs">
                <tr><th className="py-1.5 pr-3 font-semibold">When</th><th className="pr-3 font-semibold">BP</th><th className="pr-3 font-semibold">Pulse</th><th className="pr-3 font-semibold">Temp</th><th className="pr-3 font-semibold">Oxygen</th><th className="pr-3 font-semibold">Breathing</th><th className="pr-3 font-semibold">Alertness</th><th className="pr-3 font-semibold">Weight</th><th className="font-semibold">NEWS2</th></tr>
              </thead>
              <tbody>
                {list.map((o) => (
                  <Fragment key={o.id}>
                  <tr className="border-t border-line">
                    <td className="py-2 pr-3 whitespace-nowrap">{when(o.at)}<span className="sub block text-xs">{o.recordedBy}</span></td>
                    <td className="pr-3 font-mono">{o.systolic != null && o.diastolic != null ? `${o.systolic}/${o.diastolic}` : '–'}</td>
                    <td className="pr-3 font-mono">{dash(o.pulse)}</td>
                    <td className="pr-3 font-mono">{dash(o.temperature)}</td>
                    <td className="pr-3 font-mono whitespace-nowrap">{o.spo2 == null ? '–' : `${o.spo2}%`}{o.onOxygen ? ' · O₂' : ''}</td>
                    <td className="pr-3 font-mono">{dash(o.respRate)}</td>
                    <td className="pr-3">{o.consciousness ? ALERT_WORD[o.consciousness] : '–'}</td>
                    <td className="pr-3 font-mono whitespace-nowrap">{o.weightKg == null ? '–' : `${o.weightKg} kg`}</td>
                    <td>{o.news2.score == null ? '–' : <News2Pill news2={o.news2} />}</td>
                  </tr>
                  {o.note && <tr><td colSpan={9} className="sub pb-2 text-[13px]">Note: {o.note}</td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

export default ObsPanel
