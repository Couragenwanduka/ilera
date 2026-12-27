import { useRef, useState } from 'react'
import CrewMap from '../crew-map'
import { isLive } from '@/lib/config'
import SceneRiskLive from './scene-risk-live'

// A crowd at a night crash. The crew wait short of it until police say it is safe.
const SceneRiskDemo = () => {
  const [clear, setClear] = useState(false)
  const [sos, setSos] = useState(false)
  const [holding, setHolding] = useState(false)
  const timer = useRef(0)
  // A one-second hold, so a tap in a pocket does not call for help. Keyboard Enter works at once.
  const start = () => { if (sos) return; setHolding(true); timer.current = window.setTimeout(() => { setSos(true); setHolding(false) }, 1000) }
  const stop = () => { window.clearTimeout(timer.current); setHolding(false) }
  return (
    <>
      <section className="flex flex-col gap-1">
        <p className="text-[13px] text-[#C8D2E2]">AMB-1 · Musa and Ifeoma · 22:40</p>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold" aria-live="polite">{clear ? 'Go in now' : 'Wait 300 m short'}<span className={`rounded px-1.5 py-0.5 font-mono text-xs ${clear ? 'bg-[#2EC4A6] text-[#0E1624]' : 'bg-[#E0782F]'}`}>{clear ? 'CLEAR' : 'WAIT'}</span></h1>
      </section>
      <p className={`rounded-2xl p-4 text-[15px] font-semibold ${clear ? 'bg-[#2EC4A6] text-[#0E1624]' : 'bg-[#E0782F]'}`}>{clear ? 'Police are with the crowd. Go to the patient. They stay until you leave.' : 'Do not drive in yet. Wait at the Total filling station with the doors locked.'}</p>
      <CrewMap label="The crash, the crowd, where to wait and the police" route={clear ? 'M84 206 L150 200' : undefined}
        pins={[{ x: 160, y: 198, label: 'Crash', tone: 'red' }, { x: 188, y: 168, label: 'Crowd · 30+', tone: 'amber' }, { x: 60, y: 186, label: 'Wait here · Total', tone: 'goal' }, { x: 60, y: 214, label: 'AMB-1', tone: 'van' }, { x: clear ? 186 : 290, y: clear ? 226 : 130, label: 'POLICE', tone: 'police' }]} />
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-[#18233A] p-3.5"><dt className="text-xs text-[#7F93AE]">Police, Central</dt><dd className="font-semibold">{clear ? '✓ On scene 22:46' : '3 min away'}</dd></div>
        <div className="rounded-2xl bg-[#18233A] p-3.5"><dt className="text-xs text-[#7F93AE]">Why</dt><dd className="text-sm">Night · crowd angry at the driver</dd></div>
        <div className="col-span-2 rounded-2xl bg-[#18233A] p-3.5"><dt className="text-xs text-[#7F93AE]">Patient</dt><dd>Man, conscious, leg bleeding</dd></div>
      </dl>
      <button type="button" className={`h-14 rounded-2xl text-base font-semibold ${clear ? 'border-[1.5px] border-[#2EC4A6] text-[#2EC4A6]' : 'bg-white text-[#0E1624]'}`} onClick={() => setClear(!clear)}>{clear ? '✓ Scene is safe · logged 22:46' : 'Police say it is safe'}</button>
      <button type="button" aria-pressed={sos} className={`flex flex-col items-center justify-center gap-0.5 select-none rounded-2xl px-4 py-4 transition-transform ${holding ? 'scale-[0.98]' : ''} ${sos ? 'border-2 border-[#FF5A4E] bg-[#3A1416]' : 'bg-[#FF5A4E]'}`} onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (sos) setSos(false); else if (e.detail === 0) setSos(true) }}>
        <span className="text-lg font-bold">{sos ? 'Help is coming · control room on the line' : holding ? 'Keep holding…' : 'Hold for help'}</span>
        <span className="text-[13px] opacity-90">{sos ? 'Your place and sound are shared with control and police' : 'If anyone threatens you. Works with no screen unlocked.'}{sos && <span className="mt-1 block text-xs underline">Tap to cancel</span>}</span>
      </button>
    </>
  )
}

const SceneRiskPage = () => (isLive ? <SceneRiskLive /> : <SceneRiskDemo />)

export default SceneRiskPage
