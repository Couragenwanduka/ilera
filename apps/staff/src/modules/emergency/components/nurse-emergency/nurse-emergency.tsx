import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { Note, PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import EmergencyLive from './nurse-emergency-live'

type Level = 'red' | 'amber' | 'green' | 'free'
const LEVEL: Record<Level, { tag: string; card: string; tagCls: string; bar: string; target: number }> = {
  red: { tag: 'RED · NOW', card: 'bg-alarm text-white', tagCls: 'bg-white/20', bar: 'bg-white', target: 0 },
  amber: { tag: 'AMBER · 30 MIN', card: 'bg-[#FFF1D6] text-[#5C3600]', tagCls: 'bg-[#8A5200] text-white', bar: 'bg-[#8A5200]', target: 30 },
  green: { tag: 'GREEN · 2 H', card: 'bg-safe text-[#1E4D33]', tagCls: 'bg-[#1E6B42] text-white', bar: 'bg-[#1E6B42]', target: 120 },
  free: { tag: 'FREE', card: 'border-[1.5px] border-dashed border-line bg-white text-ink', tagCls: 'bg-mist text-muted', bar: 'bg-transparent', target: 0 },
}
type Bay = { bay: string; t: Level; name: string; what: string; mins: number; steps: Array<[string, string]>; family: string; bill: string }
const BAYS: Bay[] = [
  { bay: 'RESUS', t: 'red', name: 'Unknown man, about 30', what: 'Road crash, okada · bleeding from the leg', mins: 6, steps: [['14:06', 'Brought in by the okada rider. Awake, pale.'], ['14:07', 'Nurse Funke: RED. The app suggested red too: pulse 128, BP 90/60.'], ['14:07', 'Resus held. Dr Okafor paged.'], ['14:08', 'Dr Okafor: coming, 2 min. Pressure on the wound, drip started.']], family: 'Not found yet. The rider left his number.', bill: 'Opens once he is stable' },
  { bay: 'BAY 1', t: 'amber', name: 'Ngozi Obi, 54', what: 'Chest pain for 1 hour', mins: 18, steps: [['13:54', 'Walked in with her daughter.'], ['13:55', 'Nurse Funke: AMBER. ECG done at 13:58.'], ['13:58', 'ECG sent to Dr Okafor.'], ['14:10', 'Waiting for the doctor. 12 min left on the clock.']], family: 'Daughter, Chidinma · here', bill: 'Opens once she is seen' },
  { bay: 'BAY 2', t: 'green', name: 'Emeka Uche, 8', what: 'Cut on the hand, bleeding stopped', mins: 25, steps: [['13:47', 'Brought by his mother.'], ['13:48', 'Nurse Kemi: GREEN. Wound cleaned and covered.'], ['14:05', 'Waiting for stitches.']], family: 'Mother · here', bill: 'Visit fee · mother paid at the desk' },
  { bay: 'BAY 3', t: 'free', name: 'Free', what: 'Cleaned at 13:40', mins: 0, steps: [['13:40', 'Cleaned and ready.']], family: '—', bill: '—' },
]

const EmergencyDemo = () => {
  const [sel, setSel] = useState(0)
  const [prepped, setPrepped] = useState(false)
  const [paged, setPaged] = useState<Record<string, boolean>>({})
  const bays = BAYS.map((b) => (prepped && b.bay === 'BAY 3' ? { ...b, name: 'Held for the woman on the way', what: 'Oxygen ready · about 6 min' } : b))
  const b = bays[sel]
  const clock = (x: Bay) => (x.t === 'free' ? (prepped && x.bay === 'BAY 3' ? 'Held' : 'Ready') : x.t === 'red' ? `${x.mins} min in · doctor 2 min away` : `${x.mins} of ${LEVEL[x.t].target} min`)
  const pct = (x: Bay) => (x.t === 'free' ? 0 : x.t === 'red' ? 100 : Math.min(100, Math.round((x.mins / LEVEL[x.t].target) * 100)))

  return (
    <>
      <PageHead kicker="Ground floor · resus and 3 bays · 14:12" title="Emergency"
        right={<>
          <span className="flex items-center gap-1.5 self-center text-xs font-semibold">
            <span className="rounded bg-alarm px-1.5 py-0.5 text-white">RED now</span><span className="rounded bg-[#8A5200] px-1.5 py-0.5 text-white">AMBER 30 min</span><span className="rounded bg-[#1E6B42] px-1.5 py-0.5 text-white">GREEN 2 h</span>
          </span>
          <Link to="/nurse/emergency/new" className={btn.primary}>New emergency</Link>
        </>} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" role="radiogroup" aria-label="Bays">
        {bays.map((x, i) => (
          <button key={x.bay} type="button" role="radio" aria-checked={sel === i} onClick={() => setSel(i)} className={`flex flex-col gap-2 rounded-2xl p-4 text-left ${LEVEL[x.t].card} ${sel === i ? 'outline-3 outline-offset-2 outline-[#0D3B37]' : ''}`}>
            <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-medium">{x.bay}</span><span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${LEVEL[x.t].tagCls}`}>{LEVEL[x.t].tag}</span></span>
            <span className="text-[15px] font-semibold">{x.name}</span>
            <span className="text-[13px] opacity-85">{x.what}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-black/10"><span className={`block h-full ${LEVEL[x.t].bar}`} style={{ width: `${pct(x)}%` }} /></span>
            <span className="text-xs font-semibold">{clock(x)}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-5">
          <Panel label="On the way in">
            <Title right={<span className="font-mono text-sm text-kola">about 6 min</span>}>On the way in</Title>
            <p className="text-[15px]">Woman, 60s, cannot breathe well. Her son called from the car on the emergency line.</p>
            <button type="button" className={prepped ? btn.done : btn.primary} onClick={() => setPrepped(!prepped)}>{prepped ? '✓ Bay 3 held, oxygen ready' : 'Hold Bay 3 for her'}</button>
            <ul className="sub flex flex-col gap-1.5 text-[13px]">
              <li><span className="font-semibold text-ink">Also coming, 25 min:</span> FRSC unit RS-14, road crash, 1 red and 1 amber. Sent from their pre-arrival form.</li>
              <li><span className="font-semibold text-ink">Our AMB-2, 18 min:</span> Tunde Adeyemi, 71, chest pain, red. Vitals come in on the way.</li>
            </ul>
          </Panel>
          <Panel label="Waiting, green">
            <Title>Waiting, green</Title>
            <ul className="flex flex-col text-sm">
              <li className="flex justify-between border-b border-rule py-2"><span>Musa Bello, 33 · sprained ankle</span><span className="font-mono">40 min</span></li>
              <li className="flex justify-between py-2"><span>Adaeze Nnaji, 19 · fever, can walk</span><span className="font-mono">22 min</span></li>
            </ul>
          </Panel>
        </div>
        <Panel label={b.name}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-display text-xl font-bold">{b.name}</p><p className="sub text-sm">{b.bay} · {b.what}</p></div>
            <span className={`rounded px-2 py-0.5 font-mono text-xs ${b.t === 'red' ? 'bg-alarm text-white' : LEVEL[b.t].tagCls}`}>{LEVEL[b.t].tag}</span>
          </div>
          <ol className="flex flex-col gap-2 border-l-2 border-mist pl-3">
            {b.steps.map(([t, text], i) => <li key={i} className="text-sm"><span className="font-mono text-xs text-muted">{t}</span> · {text}</li>)}
          </ol>
          <dl className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">Family</dt><dd>{b.family}</dd></div>
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">Bill</dt><dd>{b.bill}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={b.t === 'free'} className={`${paged[b.bay] ? btn.done : btn.primary} flex-1`} onClick={() => setPaged({ ...paged, [b.bay]: !paged[b.bay] })}>
              {b.t === 'free' ? 'Nothing to page' : paged[b.bay] ? '✓ Paged again' : b.t === 'red' ? 'Page Dr Okafor again' : 'Page the doctor'}
            </button>
            {b.bay === 'RESUS' && <Link to="/nurse/ambulance/unknown" className={btn.secondary}>Unknown patient steps</Link>}
          </div>
          <Note tone="safe">Treat first. Nobody is asked for money or a police report before care.</Note>
        </Panel>
      </div>
    </>
  )
}

const EmergencyPage = () => (isLive ? <EmergencyLive /> : <EmergencyDemo />)

export default EmergencyPage
