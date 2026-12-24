import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { btn, inputCls } from '../../components/styles'
import { Avatar, Note, PageHead, Panel, Pill } from '../../components/ui'

const QUEUE = [
  { at: '10:41', name: 'Bola Adeyemi', sub: 'For Dr Okafor at 11:00 · 4 min', state: 'With you' },
  { at: '10:44', name: 'Kelechi Okonkwo', sub: 'Walk-in · chest tight', state: '! See first' },
  { at: '10:26', name: 'Femi Ojo', sub: 'For Dr Nwachukwu at 11:15 · 14 min', state: 'Waiting' },
  { at: '10:32', name: 'Ibrahim Musa', sub: 'For Dr Okafor at 11:30 · 8 min', state: 'Waiting' },
  { at: '10:38', name: 'Grace Eze', sub: 'For Dr Nwachukwu at 11:45 · 2 min', state: 'Waiting' },
]
type V = { key: string; label: string; unit: string; value: string; check: (v: string) => [string, boolean] | null }
const num = (v: string) => Number(v.replace(',', '.'))
const FIELDS: V[] = [
  { key: 'bp', label: 'Blood pressure', unit: 'mmHg', value: '122/78', check: (v) => { const [a] = v.split('/').map(Number); return a ? (a >= 140 ? ['↑ High', false] : a < 90 ? ['↓ Low', false] : ['✓ Normal', true]) : null } },
  { key: 'pulse', label: 'Pulse', unit: 'per min', value: '84', check: (v) => (v ? (num(v) > 100 ? ['↑ Fast', false] : num(v) < 50 ? ['↓ Slow', false] : ['✓ Normal', true]) : null) },
  { key: 'temp', label: 'Temperature', unit: '°C', value: '37.1', check: (v) => (v ? (num(v) >= 37.8 ? ['↑ Fever', false] : ['✓ Normal', true]) : null) },
  { key: 'ox', label: 'Oxygen', unit: '%', value: '97', check: (v) => (v ? (num(v) < 94 ? ['↓ Low', false] : ['✓ Normal', true]) : null) },
  { key: 'breath', label: 'Breathing', unit: 'per min', value: '22', check: (v) => (v ? (num(v) > 20 ? ['↑ A bit fast', false] : ['✓ Normal', true]) : null) },
  { key: 'weight', label: 'Weight', unit: 'kg', value: '', check: (v) => (v ? ['✓ Saved', true] : null) },
]

// Vitals before the doctor. Values are checked when the nurse leaves the field, not on every key.
const VitalsPage = () => {
  const confirm = useConfirm()
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map((f) => [f.key, f.value])))
  const [shown, setShown] = useState<Record<string, boolean>>(Object.fromEntries(FIELDS.map((f) => [f.key, !!f.value])))
  const [note, setNote] = useState('Cough for 2 weeks, worse at night. Breathing a bit fast at rest.')
  const [sent, setSent] = useState(false)
  const [saved, setSaved] = useState(false)

  return (
    <>
      <PageHead kicker="Before they see the doctor" title="Vitals and triage" />
      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-3">
          <p className="sub text-sm font-semibold">Queue · 5</p>
          <ol className="flex flex-col gap-2">
            {QUEUE.map((q, i) => (
              <li key={q.name} className={`panel flex flex-col gap-1 p-3.5 ${i === 0 ? 'ring-2 ring-teal' : ''}`}>
                <span className="flex items-center justify-between gap-2"><span className="font-semibold">{q.name}</span>
                  <Pill tone={q.state === 'With you' ? 'safe' : q.state.startsWith('!') ? 'alarm' : 'muted'}>{q.state}</Pill></span>
                <span className="sub text-[13px]"><span className="font-mono">{q.at}</span> · {q.sub}</span>
              </li>
            ))}
          </ol>
          <p className="sub text-[13px]">Walk-ins marked "See first" go to the top.</p>
        </div>
        <Panel label="Bola Adeyemi">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar ini="BA" size={48} />
            <span className="flex flex-1 flex-col"><span className="font-display text-xl font-bold">Bola Adeyemi</span><span className="sub text-sm">29 · Male · <span className="font-mono">PT-01177</span> · first visit</span></span>
          </div>
          <Note tone="alarm"><span className="font-bold">!</span> Allergic to penicillin · he told you today</Note>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => {
              const res = shown[f.key] ? f.check(vals[f.key]) : null
              return (
                <label key={f.key} className={`flex flex-col gap-1 rounded-2xl p-3.5 ${res && !res[1] ? 'bg-[#FCE9DC]' : 'bg-desk'}`}>
                  <span className="flex justify-between text-[13px] font-semibold">{f.label}{res && <span className={res[1] ? 'text-[#1E6B43]' : 'text-[#8A3F0E]'}>{res[0]}</span>}</span>
                  <span className="flex items-baseline gap-2">
                    <input className={`${inputCls} font-mono text-lg`} inputMode="decimal" value={vals[f.key]} placeholder={f.key === 'weight' ? 'Add it' : ''}
                      onChange={(e) => { setVals({ ...vals, [f.key]: e.target.value }); setShown({ ...shown, [f.key]: false }); setSent(false) }}
                      onBlur={() => setShown({ ...shown, [f.key]: true })} />
                    <span className="sub text-xs whitespace-nowrap">{f.unit}</span>
                  </span>
                </label>
              )
            })}
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Note for the doctor <span className="sub font-normal">short, what you saw</span>
            <textarea rows={3} className={inputCls} value={note} onChange={(e) => { setNote(e.target.value); setSent(false) }} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${btn.secondary} flex-1`} onClick={() => setSaved(true)}>{saved ? '✓ Saved' : 'Save, finish later'}</button>
            <button type="button" className={`${sent ? btn.done : btn.primary} flex-[1.5]`} onClick={async () => { if (sent || await confirm({ title: 'Send these readings to Dr Okafor?', body: 'She sees them straight away.', yes: 'Send' })) { setSent(!sent) } }}>{sent ? '✓ Sent · Dr Okafor can see it' : 'Send to Dr Okafor'}</button>
          </div>
        </Panel>
      </div>
    </>
  )
}

export default VitalsPage
