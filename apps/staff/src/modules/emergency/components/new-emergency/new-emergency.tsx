import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { btn, inputCls } from '@/components/styles'
import { AiTag, Choice, Note, PageHead, Panel, Switch, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import NewEmergencyLive from './new-emergency-live'

type Colour = 'red' | 'amber' | 'green'
const COLOURS: Array<{ k: Colour; tag: string; what: string; on: string; off: string }> = [
  { k: 'red', tag: 'RED · NOW', what: 'Seen now, in resus', on: 'bg-alarm text-white', off: 'border-2 border-alarm bg-[#FDECEA] text-alarm' },
  { k: 'amber', tag: 'AMBER · 30 MIN', what: 'Seen within 30 minutes', on: 'bg-[#8A5200] text-white', off: 'border-2 border-[#8A5200] bg-[#FFF1D6] text-[#8A5200]' },
  { k: 'green', tag: 'GREEN · 2 H', what: 'Can wait, safe to sit', on: 'bg-[#1E6B42] text-white', off: 'border-2 border-[#1E6B42] bg-safe text-[#1E6B42]' },
]
const AGE_WORD: Record<string, string> = { Child: 'child', '18 to 40': 'about 30', '40 to 65': 'about 50', 'Over 65': 'over 65' }
const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))

// A new emergency in under a minute. The AI suggests a colour; the nurse picks it.
const NewEmergencyDemo = () => {
  const [secs, setSecs] = useState(48)
  const [who, setWho] = useState<'known' | 'unknown'>('unknown')
  const [name, setName] = useState('')
  const [sex, setSex] = useState('Man')
  const [age, setAge] = useState('18 to 40')
  const [what, setWhat] = useState('Road crash on an okada. Bleeding from the left leg. Awake, answering.')
  const [came, setCame] = useState('Okada or taxi')
  const [gun, setGun] = useState(false)
  const [colour, setColour] = useState<Colour | null>(null)
  const [started, setStarted] = useState(false)
  useEffect(() => { if (started) return; const t = window.setInterval(() => setSecs((s) => s + 1), 1000); return () => window.clearInterval(t) }, [started])
  const then = !colour ? 'Pick a colour to start.' : colour === 'red' ? 'Resus is held and Dr Okafor is paged now. The bill opens later.' : colour === 'amber' ? 'Bay 3 is held. The doctor on call gets a message, not a page.' : 'Goes to the waiting list. Check again in 1 hour.'

  if (started) {
    return (
      <Panel label="Care started" className="max-w-xl">
        <p className={`self-start rounded px-2 py-0.5 font-mono text-xs ${COLOURS.find((c) => c.k === colour)!.on}`}>{COLOURS.find((c) => c.k === colour)!.tag}</p>
        <h1 className="font-display text-2xl font-bold">Care started · {who === 'unknown' ? `Unknown ${sex.toLowerCase()}, ${AGE_WORD[age]}` : name || 'patient'}</h1>
        <p>{then}</p>
        <Link to="/nurse/emergency" className={btn.primary}>Back to Emergency</Link>
      </Panel>
    )
  }

  return (
    <>
      <PageHead kicker="Takes under a minute. Everything else can wait." title="New emergency" right={<span className="chip self-center rounded-full px-3 py-1 font-mono text-sm">arrived 14:06 · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>} />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Who">
            <Title>Who</Title>
            <Choice label="Who" value={who} onChange={setWho} options={[{ value: 'known', label: 'Known patient' }, { value: 'unknown', label: 'Unknown patient' }]} />
            {who === 'known' ? (
              <input aria-label="Name or PT number" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name or PT number" />
            ) : (
              <>
                <Choice label="Sex" value={sex} onChange={setSex} options={opts(['Man', 'Woman'])} />
                <Choice label="Age" value={age} onChange={setAge} options={opts(['Child', '18 to 40', '40 to 65', 'Over 65'])} />
                <p className="sub text-[13px]">Saved as "Unknown {sex.toLowerCase()}, {AGE_WORD[age]}". The admin links the real record later.</p>
              </>
            )}
          </Panel>
          <Panel label="What happened">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">What happened<textarea rows={2} className={inputCls} value={what} onChange={(e) => setWhat(e.target.value)} /></label>
            <p className="text-sm font-semibold">How they came</p>
            <Choice label="How they came" value={came} onChange={setCame} options={opts(['Walked in', 'Family', 'Okada or taxi', 'Ambulance', 'Police'])} />
            <dl className="grid grid-cols-4 gap-2 font-mono">
              {[['Pulse', '128'], ['BP', '90/60'], ['Oxygen', '96%'], ['Awake?', 'Talking']].map(([k, v], i) => (
                <div key={k} className={`rounded-xl p-2.5 ${i < 2 ? 'bg-[#FBE4E2]' : 'bg-desk'}`}><dt className="font-sans text-xs font-semibold text-muted">{k}</dt><dd className="text-lg">{v}</dd></div>
              ))}
            </dl>
            <Switch on={gun} onChange={setGun} label="Gunshot or knife wound" />
            {gun && <Note tone="safe">Treat now. By law nobody waits for a police report or payment. The admin tells the police after; that is not your job now.</Note>}
          </Panel>
        </div>
        <Panel label="Colour" className="self-start">
          <div className="flex flex-col gap-1.5 rounded-2xl bg-[#F4F0FD] p-3.5">
            <p className="flex items-center gap-2"><AiTag>AI SUGGESTS</AiTag><span className="rounded bg-alarm px-1.5 py-0.5 font-mono text-xs text-white">RED</span></p>
            <p className="text-sm">Pulse fast, blood pressure low, heavy bleeding. These together can mean losing a lot of blood.</p>
            <p className="sub text-xs">A suggestion. You pick the colour.</p>
          </div>
          <div role="radiogroup" aria-label="Colour" className="flex flex-col gap-2">
            {COLOURS.map((c) => (
              <button key={c.k} type="button" role="radio" aria-checked={colour === c.k} onClick={() => setColour(c.k)} className={`flex flex-col rounded-2xl p-3.5 text-left ${colour === c.k ? c.on : c.off}`}>
                <span className="font-mono text-sm font-medium">{c.tag}</span><span className="text-sm">{c.what}</span>
              </button>
            ))}
          </div>
          <p className="text-sm" role="status">{then}</p>
          <button type="button" disabled={!colour} className={btn.primary} onClick={() => setStarted(true)}>{colour ? 'Start care' : 'Pick a colour first'}</button>
        </Panel>
      </div>
    </>
  )
}

const NewEmergencyPage = () => (isLive ? <NewEmergencyLive /> : <NewEmergencyDemo />)

export default NewEmergencyPage
