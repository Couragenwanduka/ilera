import { useState } from 'react'
import ClockRing from '../shared/ClockRing'
import CrewMap from './CrewMap'
import { isLive } from '../../lib/config'
import CrewLive from './live/CrewLive'

const STAGES = ['On the way', 'On scene', 'To the heart lab', 'Handover']
const MIN = [29, 36, 48, 68]
const TITLE = ['9 min to the blue gate', 'With Tunde', '23 min · expressway', 'At the door']
const ACTS: Array<[string, string, string]> = [['cpr', 'Took over CPR', '14:25:30'], ['shock', 'Shock given', '14:26:10'], ['pulse', 'Pulse back', '14:27:40'], ['adr', 'Adrenaline', '14:28:15'], ['ecg', 'ECG photo', '14:30:05'], ['doc', 'Call Dr Okafor', '14:31:00']]
const MIST: Array<[string, string, string]> = [
  ['M', 'Mechanism', 'Collapsed at home 14:16, chest pain from 13:50. Possible inferior heart attack on ECG.'],
  ['I', 'Injuries', 'Arrest. Bystander CPR 9 min by daughter, coached. 1 shock, pulse back 14:27.'],
  ['S', 'Signs', 'Pulse 102 · BP 104/68 · oxygen 96% · awake, confused.'],
  ['T', 'Treatment', 'Adrenaline 1 mg 14:28 · oxygen · aspirin 300 mg after the doctor said yes.'],
]
const card = 'rounded-2xl bg-[#18233A] p-4'

// Tunde's job on the AMB-2 phone, by stage. The demo lets you step through it.
const JobDemo = () => {
  const [t, setT] = useState(0)
  const [done, setDone] = useState<Record<string, string>>({ cpr: '14:25:30', shock: '14:26:10' })
  const [handed, setHanded] = useState(false)
  const logged = ACTS.filter(([k]) => done[k]).map(([, l, at]) => `${at.slice(0, 5)} ${l}`)

  return (
    <>
      <section className="flex items-center gap-4">
        <ClockRing mins={MIN[t]} label="min since the pain" size={84} />
        <div className="flex flex-1 flex-col gap-1">
          <p className="text-[13px] text-[#C8D2E2]">AMB-2 · Chidi and Grace</p>
          <h1 className="font-display text-2xl leading-tight font-bold" aria-live="polite">{TITLE[t]}</h1>
          <span className="self-start rounded bg-[#FF5A4E] px-1.5 py-0.5 font-mono text-xs font-medium">RED</span>
        </div>
      </section>
      <div role="tablist" aria-label="Stage" className="grid grid-cols-4 gap-1">
        {STAGES.map((s, i) => <button key={s} role="tab" type="button" aria-selected={t === i} onClick={() => setT(i)} className={`h-11 rounded-xl px-1 text-xs leading-tight font-semibold ${t === i ? 'bg-white text-[#0E1624]' : 'border border-[#2C3A52] text-[#C8D2E2]'}`}>{s}</button>)}
      </div>
      <p className="rounded-2xl bg-[#3A1416] p-3.5 text-sm">Cardiac arrest at 14:16. Daughter doing CPR, coached on the line. Defib ready.</p>

      {t === 0 && (<>
        <CrewMap label="Route from the hospital to the blue gate" route="M300 170 C250 175 200 190 176 196" pins={[{ x: 300, y: 170, label: 'AMB-2', tone: 'van' }, { x: 170, y: 198, label: 'Blue gate', tone: 'goal' }, { x: 320, y: 40, label: 'Teaching hosp.', tone: 'hosp' }]} />
        <div className={card}><p className="text-xs font-semibold text-[#7F93AE]">Finding the house</p><p className="text-[15px]">Blue gate, opposite the filling station. Femi is waiting at the gate in a red shirt.</p></div>
        <div className={card}><p className="text-xs font-semibold text-[#7F93AE]">Patient and scene</p><p className="text-[15px]">Tunde, 71 · high BP · amlodipine · no allergies. Scene: house, family only, safe.</p></div>
      </>)}

      {t === 1 && (<>
        <p className="text-sm text-[#C8D2E2]">Tap as you go. The time is written for you.</p>
        <div className="grid grid-cols-2 gap-2">
          {ACTS.map(([k, l, at]) => <button key={k} type="button" aria-pressed={!!done[k]} onClick={() => { const n = { ...done }; if (n[k]) delete n[k]; else n[k] = at; setDone(n) }}
            className={`flex h-20 flex-col items-start justify-center rounded-2xl px-3.5 text-left ${done[k] ? 'bg-[#2EC4A6] text-[#0E1624]' : k === 'cpr' || k === 'shock' ? 'border-[1.5px] border-[#FF5A4E] bg-[#18233A]' : 'border border-[#2C3A52] bg-[#18233A]'}`}>
            <span className="font-semibold">{l}</span><span className="font-mono text-xs opacity-80">{done[k] ? `✓ ${done[k]}` : 'tap to log'}</span></button>)}
        </div>
        <div className={card}><p className="text-xs font-semibold text-[#7F93AE]">Logged</p><p className="font-mono text-sm" role="status">{logged.length ? logged.join(' · ') : 'Nothing yet'}</p></div>
      </>)}

      {t === 2 && (<>
        <p className="rounded-2xl bg-[#2A2350] p-3.5 text-sm">New: Teaching hospital, Ituku-Ozalla. Dr Okafor changed it at 14:35. Heart lab ready 15:00.</p>
        <CrewMap label="Route on the expressway to the Teaching hospital" route="M176 196 L250 132 L320 44" pins={[{ x: 228, y: 150, label: 'AMB-2', tone: 'van' }, { x: 320, y: 40, label: 'Teaching hosp.', tone: 'hosp' }]} />
        <dl className="grid grid-cols-3 gap-2">{[['Pulse', '102'], ['BP', '104/68'], ['Oxygen', '96%']].map(([k, v]) => <div key={k} className={card}><dt className="text-xs text-[#7F93AE]">{k}</dt><dd className="font-mono text-xl">{v}</dd></div>)}</dl>
        <p className="flex items-center gap-2 text-[13px] text-[#C8D2E2]"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#2EC4A6]" />Sending vitals every minute · 3G · saved on the phone if it drops</p>
      </>)}

      {t === 3 && (<>
        <p className="text-sm text-[#C8D2E2]">Made from what you tapped. Read it out, then they accept.</p>
        <dl className="flex flex-col gap-2">{MIST.map(([k, n, v]) => <div key={k} className={`${card} flex gap-3`}><dt className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-white font-display font-bold text-[#0E1624]" title={n}>{k}<span className="sr-only">, {n}</span></dt><dd className="text-[15px]">{v}</dd></div>)}</dl>
        <button type="button" className={`h-14 rounded-2xl text-base font-semibold ${handed ? 'border-[1.5px] border-[#2EC4A6] text-[#2EC4A6]' : 'bg-[#2EC4A6] text-[#0E1624]'}`} onClick={() => setHanded(!handed)}>{handed ? '✓ Dr Nnamdi Ude accepted 14:58' : 'Hand over to Dr Ude'}</button>
      </>)}
    </>
  )
}

const JobPage = () => (isLive ? <CrewLive /> : <JobDemo />)

export default JobPage
