import { useState } from 'react'
import { Note, Panel } from '@/components/ui'
import { isLive } from '@/lib/config'
import MedicinesLive from './medicine-round-live'

const GROUPS = [
  { bed: 'Bed 1', name: 'Emeka Nwosu', note: 'no allergies', doses: [{ id: 'e1', drug: 'Aspirin', why: 'heart', dose: '75 mg', route: 'by mouth' }, { id: 'e2', drug: 'Bisoprolol', why: 'heart rate', dose: '2.5 mg', route: 'by mouth' }] },
  { bed: 'Bed 3', name: 'Rukayat Sule', note: 'going home today', doses: [{ id: 'r1', drug: 'Paracetamol', why: 'pain', dose: '1 g', route: 'by mouth' }] },
  { bed: 'Bed 4', name: 'Halima Yusuf', note: 'check pulse first', doses: [{ id: 'h1', drug: 'Furosemide', why: 'fluid', dose: '40 mg', route: 'into a vein' }, { id: 'h2', drug: 'Metformin', why: 'blood sugar', dose: '500 mg', route: 'by mouth, with food' }] },
]
const RIGHTS = ['Right person', 'Right medicine', 'Right dose', 'Right time', 'Right way']
const ROUNDS = [['08:00', 'done'], ['12:00', 'now'], ['18:00', 'later']] as const
const total = GROUPS.reduce((n, g) => n + g.doses.length, 0)

const MedicinesDemo = () => {
  const [given, setGiven] = useState<Record<string, string>>({})
  const done = Object.keys(given).length
  const at = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date())
  const toggle = (id: string) => setGiven((g) => { const n = { ...g }; if (n[id]) delete n[id]; else n[id] = at(); return n })

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1"><p className="sub text-sm">Ward 2 · 12:00 round</p><h1 className="font-display text-[30px] font-bold">Medicine round</h1></div>
        <ol className="flex gap-1.5" aria-label="Rounds today">
          {ROUNDS.map(([t, s]) => <li key={t} aria-current={s === 'now' ? 'step' : undefined} className={`rounded-full px-3 py-1 font-mono text-sm ${s === 'now' ? 'bg-accent text-white' : s === 'done' ? 'bg-safe text-[#1E6B43]' : 'chip'}`}>{t}{s === 'done' && ' ✓'}</li>)}
        </ol>
      </header>
      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          <p className="text-[15px] font-semibold" role="status">{done} of {total} given</p>
          {GROUPS.map((g) => (
            <Panel key={g.bed} label={`${g.bed}, ${g.name}`}>
              <p className="flex flex-wrap items-baseline gap-2"><span className="sub text-sm font-semibold">{g.bed}</span><span className="text-lg font-semibold">{g.name}</span><span className={`text-sm ${g.note === 'check pulse first' ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>· {g.note}</span></p>
              <ul className="flex flex-col gap-2">
                {g.doses.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-desk p-3.5">
                    <span className="flex flex-1 flex-col"><span className="font-semibold">{d.drug} <span className="sub font-normal">· {d.why}</span></span><span className="text-sm"><span className="font-mono">{d.dose}</span> · {d.route}</span></span>
                    <button type="button" aria-pressed={!!given[d.id]} onClick={() => toggle(d.id)}
                      className={`h-11 rounded-xl px-4 text-sm font-semibold ${given[d.id] ? 'bg-safe text-[#1E6B43]' : 'bg-accent text-white'}`}>{given[d.id] ? `✓ Given · ${given[d.id]}` : 'Scan and give'}</button>
                  </li>
                ))}
              </ul>
              {g.bed === 'Bed 4' && <Note tone="kola"><span className="font-bold">!</span> Halima's furosemide: check her pulse first. If it's over 100, ask Dr Okafor before giving it.</Note>}
            </Panel>
          ))}
        </div>
        <Panel label="Before every dose" className="self-start">
          <p className="text-[15px] font-semibold">Before every dose</p>
          <p className="sub text-sm">Scan the wristband first</p>
          <ul className="flex flex-col gap-1.5">{RIGHTS.map((r) => <li key={r} className="flex items-center gap-2 text-[15px]"><span aria-hidden="true" className="text-teal">✓</span>{r}</li>)}</ul>
          <p className="sub text-[13px]">The scan checks the band against the prescription. A wrong patient or dose stops the button.</p>
        </Panel>
      </div>
    </>
  )
}

const MedicinesPage = () => (isLive ? <MedicinesLive /> : <MedicinesDemo />)

export default MedicinesPage
