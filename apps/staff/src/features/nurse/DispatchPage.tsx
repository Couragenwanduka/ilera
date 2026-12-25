import { useState } from 'react'
import { Link } from 'react-router'
import ClockRing from '../shared/ClockRing'
import Moments from './Moments'
import { isLive } from '../../lib/config'
import DispatchLive from './live/DispatchLive'

const MOMENTS: Array<[string, string]> = [['14:10', 'The call'], ['14:16', 'He collapses'], ['14:25', 'Crew there'], ['14:35', 'New hospital'], ['14:58', 'At the door']]
const MIN = [20, 26, 35, 45, 68]
type JobKey = 'tunde' | 'labour' | 'crash' | 'fall'
const JOBS: Record<JobKey, { name: string; unit: string; red: boolean; status: (t: number) => string }> = {
  tunde: { name: 'Tunde Adeyemi, 71', unit: 'AMB-2', red: true, status: (t) => ['On the call with Nurse Funke', 'Not breathing · Bola doing CPR, coached', 'Crew working · 1 shock · pulse back 14:27', 'Going to Teaching hospital · heart lab ready', 'Handed over · heart lab at 15:00'][t] },
  labour: { name: 'Woman in labour, 25', unit: 'AMB-3', red: false, status: (t) => ['AMB-3 leaving for Abakpa', 'Abakpa Rd flooded · back road, +4 min', 'With her · contractions 3 min apart', 'Coming in · labour ward told', 'Arrived · labour ward'][t] },
  crash: { name: 'Crash on Ogui Rd', unit: 'FRSC', red: true, status: () => '3 calls merged · crowd at scene · police asked · FRSC bringing 1 red' },
  fall: { name: 'Fall, 30 km, Nsukka road', unit: 'STATE', red: false, status: () => 'Out of range · passed to the state ambulance 14:06' },
}
const detail = (k: JobKey, t: number) => {
  if (k === 'tunde') return {
    now: ['Possible heart attack. AMB-2 is getting ready.', 'He has stopped breathing. Bola is pushing on his chest. The coach is on her phone.', 'The crew took over. One shock. His heart is beating again.', 'Dr Okafor saw the ECG. Going to the heart lab, not to us.', "At the Teaching hospital door. Dr Ude's team took him."][t],
    rows: [
      ['Caller', t === 0 ? 'Bola, his daughter · on line 1' : t === 1 ? 'Bola · CPR coach on her phone · line open' : 'Bola · riding in front with the driver'],
      ['Van', ['AMB-2 · 12 min · Zik Ave is clear', 'AMB-2 · 9 min · told: arrest', 'AMB-2 · Chidi and Grace on scene', 'AMB-2 · 23 min by the expressway', 'AMB-2 · back in service 15:20'][t]],
      ['Going to', t < 3 ? 'Obioma Specialist Hospital · ECG and clot-buster, 12 min' : 'Teaching hospital, Ituku-Ozalla · heart lab and an ICU bed. Ours is full.'],
      ['Vitals', t < 2 ? 'Not yet' : t === 2 ? 'BP 92/60 · pulse 118 · oxygen 94%' : 'BP 104/68 · pulse 102 · oxygen 96%'],
    ],
    links: t <= 1 ? [['Open the call', '/nurse/ambulance/call']] : t === 4 ? [['Look back', '/nurse/ambulance/look-back']] : [['Open the call', '/nurse/ambulance/call']],
    gate: t <= 1, clock: 'minutes since the pain started',
  }
  if (k === 'labour') return { now: 'Abakpa Road is flooded at the bridge. The AI sent AMB-3 by the back road, 4 minutes longer.', rows: [['Caller', 'Her husband · app request 13:58'], ['Van', 'AMB-3 · Musa and Ifeoma'], ['Going to', 'Obioma Specialist Hospital · labour ward'], ['Why amber', 'Water broke, first baby, not pushing yet']], links: [], gate: false, clock: 'labour, first baby' }
  if (k === 'crash') return { now: 'Okada and car. A crowd gathered, so the crew waits for the police before getting out.', rows: [['Callers', '3 calls in 2 min, merged into one job'], ['Help', 'FRSC RS-14 on scene · police, Central division'], ['Patients', '1 red: unknown man, about 30 · 1 green'], ['Rule', 'Treat first. Nobody asks for money or a police report.']], links: [['Emergency screen', '/nurse/emergency'], ['Unknown patient', '/nurse/ambulance/unknown']], gate: false, clock: 'not timed by us' }
  return { now: 'Too far for our vans. The state ambulance service took it in one tap.', rows: [['Caller', 'Neighbour · app 14:05'], ['Passed to', 'State ambulance service · 14:06'], ['We still', 'Text the caller every 10 min until they arrive'], ['Range', 'Our vans go 25 km. Admin sets this.']], links: [], gate: false, clock: 'not timed by us' }
}
const EDGES = [['dropped', 'The call dropped'], ['unknown', 'Unknown patient'], ['many', 'Bus crash, 14 hurt'], ['breakdown', 'Van broke down'], ['full', 'Every ICU full'], ['fake', 'Maybe a fake call']]

// A drawn map of Enugu, not a real one: roads, the river, our hospital, and the vans for each moment.
const VANS = [
  { amb2: [120, 300], amb3: [430, 330] }, { amb2: [220, 230], amb3: [470, 250] }, { amb2: [300, 170], amb3: [560, 190] },
  { amb2: [420, 90], amb3: [520, 260] }, { amb2: [600, 60], amb3: [380, 330] },
]
const Map = ({ t, sel, onPick }: { t: number; sel: JobKey; onPick: (k: JobKey) => void }) => {
  const v = VANS[t]
  const pin = (k: JobKey, x: number, y: number, red: boolean) => (
    <g role="button" tabIndex={0} aria-label={JOBS[k].name} onClick={() => onPick(k)} onKeyDown={(e) => { if (e.key === 'Enter') onPick(k) }} className="cursor-pointer">
      {sel === k && <circle cx={x} cy={y} r="18" fill="none" stroke="#FFFFFF" strokeWidth="2" />}
      <circle cx={x} cy={y} r="10" fill={red ? '#FF5A4E' : '#E0A33A'} className={red && t <= 1 && k === 'tunde' ? 'blink' : ''} />
    </g>
  )
  return (
    <svg viewBox="0 0 700 380" className="h-full w-full" role="group" aria-label="Map of live jobs">
      <rect width="700" height="380" fill="#0B2E2B" />
      <path d="M0 250 C120 230 200 290 330 260 S560 200 700 230" fill="none" stroke="#164A55" strokeWidth="18" />
      {['M40 340 L660 40', 'M0 160 L700 140', 'M220 0 L300 380', 'M480 0 L520 380', 'M80 60 C200 120 360 80 620 300'].map((d) => <path key={d} d={d} fill="none" stroke="#1E5A54" strokeWidth="6" strokeLinecap="round" />)}
      {t === 1 && <path d="M470 250 L510 300" stroke="#FF5A4E" strokeWidth="5" strokeDasharray="6 5" />}
      {t <= 2 && <path d={`M${v.amb2[0]} ${v.amb2[1]} L300 170`} fill="none" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="5 6" opacity="0.7" />}
      {t >= 3 && t < 4 && <path d={`M${v.amb2[0]} ${v.amb2[1]} L600 60`} fill="none" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="5 6" opacity="0.7" />}
      <g aria-hidden="true"><rect x="108" y="288" width="24" height="24" rx="6" fill="#FFFFFF" /><path d="M120 293v14M113 300h14" stroke="#0D3B37" strokeWidth="3" /></g>
      <text x="138" y="326" fill="#B5D3CE" fontSize="11">Us</text>
      <g aria-hidden="true"><rect x="588" y="48" width="24" height="24" rx="6" fill="#DDF1EE" /><path d="M600 53v14M593 60h14" stroke="#0D3B37" strokeWidth="3" /></g>
      <text x="560" y="92" fill="#B5D3CE" fontSize="11">Teaching hospital</text>
      {pin('tunde', 300, 170, true)}
      {pin('labour', 560, 190, false)}
      {pin('crash', 200, 120, true)}
      {pin('fall', 40, 40, false)}
      {Object.entries(v).map(([k, [x, y]]) => (
        <g key={k} aria-hidden="true"><rect x={x - 16} y={y - 9} width="32" height="18" rx="5" fill="#FFFFFF" /><text x={x} y={y + 4} textAnchor="middle" fontSize="9" fontWeight="700" fill="#0D3B37">{k === 'amb2' ? 'AMB-2' : 'AMB-3'}</text></g>
      ))}
    </svg>
  )
}

const DispatchDemo = () => {
  const [t, setT] = useState(0)
  const [sel, setSel] = useState<JobKey>('tunde')
  const j = JOBS[sel]
  const d = detail(sel, t)

  return (
    <div className="-m-5 flex min-h-[calc(100vh)] flex-col gap-4 bg-[#071F1D] p-5 text-white lg:-m-8 lg:p-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Control room</h1>
        <span className="text-sm text-[#B5D3CE]">Enugu · {MOMENTS[t][0]} · 4 live jobs</span>
        <span className="ml-auto flex flex-wrap gap-2 text-sm">
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1"><span className={`h-2 w-2 rounded-full ${t <= 1 ? 'bg-[#FF5A4E]' : 'bg-[#2E8B57]'}`} />{t <= 1 ? 'Line 1 · Bola, 6:40' : 'Lines 1 and 2 free'}</span>
          <span className="rounded-full bg-white/10 px-3 py-1">{t === 4 ? '2 vans free · 1 being cleaned' : '1 van free · AMB-4 in service'}</span>
        </span>
      </header>
      <div className="grid flex-1 gap-4 xl:grid-cols-[1fr_330px]">
        <div className="flex min-w-0 flex-col gap-3">
          <section className="aspect-[700/380] overflow-hidden rounded-3xl bg-[#0B2E2B]" aria-label="Map"><Map t={t} sel={sel} onPick={setSel} /></section>
          <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Live jobs">
            {(Object.keys(JOBS) as JobKey[]).map((k) => (
              <li key={k}>
                <button type="button" aria-pressed={sel === k} onClick={() => setSel(k)} className={`flex h-full w-full gap-3 rounded-2xl p-3 text-left ${sel === k ? 'bg-white text-[#0D3B37]' : 'bg-white/8'}`}>
                  <span className={`w-1 flex-none rounded-full ${JOBS[k].red ? 'bg-[#FF5A4E]' : 'bg-[#E0A33A]'}`} />
                  <span className="flex flex-col"><span className="font-semibold">{JOBS[k].name}</span><span className="font-mono text-xs opacity-75">{JOBS[k].unit}</span><span className="text-[13px] opacity-85">{JOBS[k].status(t)}</span></span>
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-[#B5D3CE]">The AI watches traffic, floods and crowds, and suggests the van and the way. The nurse decides.</p>
        </div>
        <section aria-label={j.name} className="flex flex-col gap-3 rounded-3xl bg-white/8 p-4">
          <div className="flex items-center gap-3">
            <ClockRing mins={sel === 'tunde' ? MIN[t] : null} label={d.clock} size={84} />
            <div className="flex flex-col gap-1"><p className="font-semibold">{j.name}</p><span className={`self-start rounded px-1.5 py-0.5 font-mono text-xs ${j.red ? 'bg-[#FF5A4E]' : 'bg-[#E0A33A] text-[#3A2600]'}`}>{j.red ? 'RED' : 'AMBER'}</span></div>
          </div>
          <p className={`rounded-2xl p-3 text-[15px] ${sel === 'tunde' && t === 1 ? 'bg-[#FF5A4E] font-semibold' : 'bg-white/10'}`}>{d.now}</p>
          <dl className="flex flex-col gap-2 text-sm">{d.rows.map(([k, v]) => <div key={k}><dt className="text-xs text-[#B5D3CE]">{k}</dt><dd>{v}</dd></div>)}</dl>
          {d.gate && <p className="rounded-xl bg-white/10 p-3 text-[13px]">Gate photo and WhatsApp pin from Bola, 14:11. Saved to the landmark book as "blue gate, Zik Ave".</p>}
          <div className="flex flex-wrap gap-2">{d.links.map(([text, to]) => <Link key={to} to={to} className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-[#0D3B37]">{text}</Link>)}</div>
        </section>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-[#B5D3CE]">Replay Tunde's emergency</span>
        <Moments items={MOMENTS} at={t} onPick={setT} dark />
      </div>
      <nav aria-label="What if" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-[#B5D3CE]">What if…</span>
        {EDGES.map(([k, l]) => <Link key={k} to={`/nurse/ambulance/${k}`} className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10">{l}</Link>)}
      </nav>
    </div>
  )
}

const DispatchPage = () => (isLive ? <DispatchLive /> : <DispatchDemo />)

export default DispatchPage
