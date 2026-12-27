import { useState } from 'react'
import { useNavigate } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { Choice, Note, PageHead, Panel, Switch, Title } from '@/components/ui'
import { PatientPicker, type PatientSummary } from '@/modules/records'
import { useErBoard, useStartCase } from '../../hooks/use-er'
import type { ArrivedBy, Colour } from '../../types'

const COLOURS: Array<{ k: Colour; tag: string; what: string; on: string; off: string }> = [
  { k: 'RED', tag: 'RED · NOW', what: 'Seen now, in resus', on: 'bg-alarm text-white', off: 'border-2 border-alarm bg-[#FDECEA] text-alarm' },
  { k: 'AMBER', tag: 'AMBER · 30 MIN', what: 'Seen within 30 minutes', on: 'bg-[#8A5200] text-white', off: 'border-2 border-[#8A5200] bg-[#FFF1D6] text-[#8A5200]' },
  { k: 'GREEN', tag: 'GREEN · 2 H', what: 'Can wait, safe to sit', on: 'bg-[#1E6B42] text-white', off: 'border-2 border-[#1E6B42] bg-safe text-[#1E6B42]' },
]
const AGE_WORD: Record<string, string> = { Child: 'child', '18 to 40': 'about 30', '40 to 65': 'about 50', 'Over 65': 'over 65' }
const CAME: Array<{ value: ArrivedBy; label: string }> = [
  { value: 'WALKED_IN', label: 'Walked in' }, { value: 'FAMILY', label: 'Family' }, { value: 'TAXI', label: 'Okada or taxi' },
  { value: 'AMBULANCE', label: 'Ambulance' }, { value: 'POLICE', label: 'Police' }, { value: 'PARTNER', label: 'Partner unit' },
]
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))

// A new emergency in under a minute. The nurse picks the colour. No confirm step.
const NewEmergencyLive = () => {
  const navigate = useNavigate()
  const board = useErBoard()
  const start = useStartCase()
  const [who, setWho] = useState<'known' | 'unknown'>('unknown')
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const [sex, setSex] = useState('Man')
  const [age, setAge] = useState('18 to 40')
  const [what, setWhat] = useState('')
  const [came, setCame] = useState<ArrivedBy>('WALKED_IN')
  const [weapon, setWeapon] = useState(false)
  const [colour, setColour] = useState<Colour | null>(null)
  const freeBays = board.data?.bays.filter((b) => !b.occupant) ?? []
  const bay = colour === 'RED' ? freeBays.find((b) => b.code === 'RESUS') ?? freeBays[0] : colour === 'AMBER' ? freeBays.find((b) => b.code !== 'RESUS') : undefined
  const description = who === 'unknown' ? `Unknown ${sex.toLowerCase()}, ${AGE_WORD[age]}` : undefined
  const ready = colour && what.trim() && (who === 'unknown' || patient)

  const go = () => {
    if (!colour) return
    start.mutate({ patientId: who === 'known' ? patient?.id : undefined, description, complaint: what.trim(), arrivedBy: came, colour, weaponWound: weapon, bay: bay?.code },
      { onSuccess: () => navigate('/nurse/emergency') })
  }

  return (
    <>
      <PageHead kicker="Takes under a minute. Everything else can wait." title="New emergency" />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Who">
            <Title>Who</Title>
            <Choice label="Who" value={who} onChange={setWho} options={[{ value: 'known', label: 'Known patient' }, { value: 'unknown', label: 'Not known yet' }]} />
            {who === 'known' ? <PatientPicker today={[]} patient={patient} onPick={setPatient} /> : (
              <>
                <Choice label="Sex" value={sex} onChange={setSex} options={opts(['Man', 'Woman'])} />
                <Choice label="Age" value={age} onChange={setAge} options={opts(['Child', '18 to 40', '40 to 65', 'Over 65'])} />
                <p className="sub text-[13px]">Saved as "{description}". Link the real record once you know who they are.</p>
              </>
            )}
          </Panel>
          <Panel label="What happened">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">What happened<textarea rows={2} maxLength={300} className={inputCls} value={what} onChange={(e) => setWhat(e.target.value)} placeholder="e.g. Road crash, bleeding from the left leg" /></label>
            <p className="text-sm font-semibold">How they came</p>
            <Choice label="How they came" value={came} onChange={setCame} options={CAME} />
            <Switch on={weapon} onChange={setWeapon} label="Gunshot or knife wound" />
            {weapon && <Note tone="safe">Treat now. By law nobody waits for a police report or payment. The admin tells the police after.</Note>}
          </Panel>
        </div>
        <Panel label="Colour" className="self-start">
          <div role="radiogroup" aria-label="Colour" className="flex flex-col gap-2">
            {COLOURS.map((c) => (
              <button key={c.k} type="button" role="radio" aria-checked={colour === c.k} onClick={() => setColour(c.k)} className={`flex flex-col rounded-2xl p-3.5 text-left ${colour === c.k ? c.on : c.off}`}>
                <span className="font-mono text-sm font-medium">{c.tag}</span><span className="text-sm">{c.what}</span>
              </button>
            ))}
          </div>
          <p className="text-sm" role="status">{!colour ? 'Pick a colour to start.' : bay ? `Goes to ${bay.label}. Page the doctor from the board.` : colour === 'GREEN' ? 'Waits in the waiting area.' : 'No bay is free: they wait at the top of the list.'}</p>
          {start.isError && <Note tone="alarm">{start.error.message}</Note>}
          <button type="button" disabled={!ready || start.isPending} className={btn.primary} onClick={go}>{start.isPending ? 'Starting…' : colour ? 'Start care' : 'Pick a colour first'}</button>
        </Panel>
      </div>
    </>
  )
}

export default NewEmergencyLive
