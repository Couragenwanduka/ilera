import { naira, useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { AiTag, Note, PageHead, Panel, Title } from '../../components/ui'
import { isLive } from '../../lib/config'
import FleetLive from './live/FleetLive'

// Calls by area. A drawn sketch of Enugu, not a real map.
const AREAS: Array<[string, number, number, number, number]> = [['Park', 120, 90, 21, 4], ['Ogui Rd', 270, 150, 17, 9], ['Zik Ave', 180, 220, 9, 3], ['Abakpa Rd', 420, 80, 12, 6], ['Expressway', 470, 230, 4, 1]]
const VANS: Array<[string, string, string, 'ok' | 'fuel' | 'off']> = [['AMB-1', 'Out on a job · back about 14:40', 'Ike N. and Sade B.', 'ok'], ['AMB-2', 'Out · Tunde Adeyemi, red', 'Chidi Eze and Grace Obi', 'ok'], ['AMB-3', 'Cleaning · ready 14:22', 'Musa K. and Ifeoma A.', 'fuel'], ['AMB-4', 'In for service until 12 Jan', 'No crew', 'off']]
const FEES: Array<[string, number]> = [['Emergency, first 10 km', 15000], ['Each km after', 800], ['Planned trip, from', 18000], ['Claimed from NEMSAS this month', 210000]]

const FleetDemo = () => {
  const confirm = useConfirm()
  const [fri, setFri] = useState(false)
  const [park, setPark] = useState(false)
  const [fixed, setFixed] = useState(false)
  const [km, setKm] = useState(25)
  const amb3: [number, number] = park ? [400, 110] : [346, 300]

  return (
    <>
      <PageHead kicker="4 vans · 6 crew today · 23 jobs this week, 4 passed to partners" title="Ambulances" />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="Where calls come from">
          <Title right={<div role="tablist" aria-label="Period" className="flex gap-1 rounded-lg bg-desk p-1">{([[false, 'This month'], [true, 'Friday evenings']] as const).map(([k, l]) => <button key={l} role="tab" type="button" aria-selected={fri === k} onClick={() => setFri(k)} className={`h-8 rounded-md px-2.5 text-xs font-semibold ${fri === k ? 'bg-accent text-white' : ''}`}>{l}</button>)}</div>}>Where calls come from</Title>
          <svg viewBox="0 0 560 340" className="w-full rounded-2xl bg-[#EEF0F6]" role="img" aria-label={AREAS.map((a) => `${a[0]} ${fri ? a[4] : a[3]} calls`).join(', ')}>
            {['M20 300 L540 40', 'M0 160 L560 150', 'M200 0 L260 340', 'M60 40 C200 120 360 60 540 300'].map((d) => <path key={d} d={d} fill="none" stroke="#D3DAE8" strokeWidth="8" strokeLinecap="round" />)}
            <g aria-hidden="true"><rect x="288" y="288" width="24" height="24" rx="6" fill="#1F2A82" /><path d="M300 293v14M293 300h14" stroke="#FFFFFF" strokeWidth="3" /></g>
            {AREAS.map(([n, x, y, w, f]) => { const v = fri ? f : w; return (
              <g key={n}><circle cx={x} cy={y} r={8 + v * 1.6} fill="#1F2A82" opacity="0.18" /><circle cx={x} cy={y} r="5" fill="#1F2A82" />
                <text x={x} y={y - 14 - v * 1.6} textAnchor="middle" fontSize="12" fontWeight="600" fill="#12142B">{n} · {v}</text></g>
            ) })}
            <g aria-hidden="true"><rect x={amb3[0] - 22} y={amb3[1] - 10} width="44" height="20" rx="6" fill="#E0782F" /><text x={amb3[0]} y={amb3[1] + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#12142B">AMB-3</text></g>
          </svg>
          <p className="sub text-[13px]">{fri ? '23 calls on Friday evenings' : '63 calls this month'} · dot size is how many calls</p>
          <dl className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs">Leaves after the call</dt><dd className="font-display text-xl font-bold">3 min</dd></div>
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs">Reaches the patient</dt><dd className="font-display text-xl font-bold">{park ? '14 min*' : '18 min'}</dd></div>
          </dl>
          <div className="flex flex-col gap-2 rounded-2xl bg-[#F4F0FD] p-4">
            <p className="flex items-center gap-2 font-semibold"><AiTag>AI IDEA</AiTag>Park AMB-3 at Abakpa junction</p>
            <p className="text-sm">On Friday evenings, 16:00 to 19:00, most calls come from Abakpa and the hospital road is slow. Waiting at the junction would save about 6 min on those calls.</p>
            <button type="button" aria-pressed={park} className={`h-9 self-start rounded-xl px-3 text-sm font-semibold ${park ? 'bg-teal-soft text-[#0D3B37]' : 'bg-accent text-white'}`} onClick={async () => { if (park || await confirm({ title: 'Try it on Fridays?', body: 'Vans wait in the new places on Friday evenings.', yes: 'Try it' })) { setPark(!park); setFri(true) } }}>{park ? '✓ Trying it Fridays · *estimate, we check in 4 weeks' : 'Try it on Fridays'}</button>
          </div>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="Vans">
            <ul className="flex flex-col divide-y divide-rule">
              {VANS.map(([id, st, crew, c]) => { const bad = c === 'fuel' && !fixed; return (
                <li key={id} className="flex flex-wrap items-center gap-2 py-3">
                  <span className="flex flex-1 flex-col"><span className="font-mono font-semibold">{id}</span><span className="text-sm">{st}</span><span className="sub text-xs">{crew}</span></span>
                  <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${c === 'off' ? 'bg-mist text-muted' : bad ? 'bg-[#FFF3E8] text-[#8A3A0C]' : 'bg-safe text-[#1E6B42]'}`}>{c === 'off' ? 'Off the road' : bad ? '! Fuel under half' : '✓ Checked 07:00'}</span>
                  {bad && <button type="button" className="h-8 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold" onClick={async () => { if (await confirm({ title: 'Mark as refilled?', yes: 'Mark refilled' })) { setFixed(true) } }}>Mark refilled</button>}
                </li>
              ) })}
            </ul>
            <p className="sub text-[13px]">Each crew checks oxygen, the stretcher, the first-aid bag and fuel at the start of a shift. A van with a red check, like no oxygen, cannot be sent.</p>
          </Panel>
          <Panel label="Fees and range">
            <Title>Fees and range</Title>
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">How far we go</span>
              <span className="flex items-center gap-1"><button type="button" aria-label="Less range" className="h-8 w-8 rounded-lg border border-line bg-white" onClick={() => setKm(Math.max(10, km - 5))}>−</button><span className="w-16 text-center font-mono" aria-live="polite">{km} km</span><button type="button" aria-label="More range" className="h-8 w-8 rounded-lg border border-line bg-white" onClick={() => setKm(Math.min(50, km + 5))}>+</button></span></div>
            <dl className="flex flex-col divide-y divide-rule text-sm">{FEES.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt>{k}</dt><dd className="font-mono">{naira(v)}</dd></div>)}</dl>
            <Note tone="safe">Emergency trips are billed after. A van never waits for money.</Note>
            <p className="sub text-[13px]">Further than {km} km, the nurse is asked to pass the job to the state ambulance service or FRSC.</p>
          </Panel>
        </div>
      </div>
    </>
  )
}

const FleetPage = () => (isLive ? <FleetLive /> : <FleetDemo />)

export default FleetPage
