import { useState } from 'react'
import { Link } from 'react-router'
import { isLive } from '@/lib/config'
import PagedLive from './paged-live'

// What the emergency page looks like on the doctor's own phone, shown at phone size.
const PagedDemo = () => {
  const [ans, setAns] = useState<null | 'coming' | 'cant'>(null)
  const steps: Array<[string, string, 'done' | 'now' | 'next' | 'skip']> = [
    ['Alert on your phone, through silent', '0:00', 'done'],
    ['Phone call to you', '0:30', ans ? 'done' : 'now'],
    ['Ward 2 speaker: "Dr Okafor, emergency, resus bay"', '1:00', ans ? 'skip' : 'next'],
    ['Dr Yakubu is called', '2:00', ans === 'cant' ? 'now' : ans ? 'skip' : 'next'],
  ]
  return (
    <div className="flex flex-col items-center gap-4">
      <Link to="/emergency" className="self-start text-sm font-semibold text-indigo">← Emergency</Link>
      <div className="flex w-[360px] max-w-full flex-col gap-4 rounded-[36px] border-8 border-ink bg-ink p-1">
        <div className={`flex min-h-[680px] flex-col gap-4 rounded-[28px] p-5 text-white ${ans === 'cant' ? 'bg-[#3A3D57]' : 'bg-alarm'}`}>
          <p className="flex justify-between text-sm opacity-80"><span>Emergency</span><span>Dr Okafor</span></p>
          <p className="font-mono text-xs font-medium tracking-wider" aria-live="polite">{ans === 'coming' ? 'EMERGENCY · YOU ARE GOING' : ans === 'cant' ? 'EMERGENCY · PASSED ON' : 'EMERGENCY · RED · 0:34'}</p>
          <p className="font-display text-4xl leading-tight font-bold">Resus bay, now</p>
          <p className="text-[15px]">Man, about 30, unknown name. Road crash, bleeding from the leg. BP 90/60, pulse 128.</p>
          <p className="text-sm opacity-80">From Nurse Funke · 2 min walk from Ward 2</p>
          <ol className="flex flex-col gap-2.5 rounded-2xl bg-black/15 p-3.5">
            {steps.map(([label, at, s]) => (
              <li key={label} className={`flex items-center gap-2.5 text-sm ${s === 'skip' ? 'line-through opacity-50' : s === 'now' ? 'font-semibold' : ''}`}>
                <span aria-hidden="true" className={`flex h-5 w-5 flex-none items-center justify-center rounded-full text-xs ${s === 'done' ? 'bg-white text-alarm' : s === 'now' ? 'bg-kola' : 'border border-white/50'}`}>{s === 'done' ? '✓' : s === 'now' ? '•' : ''}</span>
                <span className="flex-1">{label}</span><span className="font-mono text-xs opacity-75">{at}</span>
              </li>
            ))}
          </ol>
          <div className="mt-auto flex flex-col gap-2">
            <button type="button" onClick={() => setAns(ans === 'coming' ? null : 'coming')} className={`h-14 rounded-2xl text-[17px] font-semibold ${ans === 'coming' ? 'bg-safe text-[#1E4D33]' : 'bg-white text-alarm'}`}>
              {ans === 'coming' ? '✓ Nurse Funke knows you are coming' : "I'm coming"}
            </button>
            <button type="button" onClick={() => setAns(ans === 'cant' ? null : 'cant')} disabled={ans === 'coming'} className="h-12 rounded-2xl border border-white/50 font-semibold disabled:opacity-40">
              {ans === 'cant' ? '✓ Sent to Dr Yakubu · Undo' : "Can't, I'm in theatre"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const PagedPage = () => (isLive ? <PagedLive /> : <PagedDemo />)

export default PagedPage
