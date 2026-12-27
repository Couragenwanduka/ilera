import { useState } from 'react'
import { Link } from 'react-router'
import { AiTag, Note, Panel, Title } from '@/components/ui'
import { btn } from '@/components/styles'
import { HOSPITAL } from '@/lib/demo/data'
import { isLive } from '@/lib/config'
import VanLinkLive from './van-link-live'

type Dest = 'th' | 'us' | 'clinic'
const PLACES: Array<{ key: Dest; name: string; mins: string; caps: Array<[string, boolean]>; note: string }> = [
  { key: 'th', name: 'Teaching hospital, Ituku-Ozalla', mins: '23 min', caps: [['Heart lab · team on call', true], ['ICU · 1 bed', true], ['ECG', true]], note: 'After an arrest he needs the heart lab and intensive care. 11 min longer, but no second trip.' },
  { key: 'us', name: `${HOSPITAL} (us)`, mins: '12 min', caps: [['ECG and clot-buster', true], ['No heart lab', false], ['ICU full, 4 of 4', false]], note: 'Clot-buster here, then a transfer later for the heart lab.' },
  { key: 'clinic', name: 'Clinic on Zik Ave', mins: '6 min', caps: [['No ECG at weekends', false], ['No ICU', false]], note: 'Turned away 3 patients this month. Shown last.' },
]
// A made-up ECG trace with raised ST segments, drawn as one path.
const beat = (x: number) => `L${x + 10},40 L${x + 14},34 L${x + 18},40 L${x + 24},40 L${x + 27},46 L${x + 31},6 L${x + 35},50 L${x + 39},28 Q${x + 47},22 ${x + 55},30 L${x + 70},40`
const ECG = `M0,40 ${[0, 70, 140, 210, 280].map(beat).join(' ')}`

const VanLinkDemo = () => {
  const [agree, setAgree] = useState(false)
  const [more, setMore] = useState(false)
  const [dest, setDest] = useState<Dest | null>(null)
  const [called, setCalled] = useState(false)
  const [sent, setSent] = useState(false)
  const canSend = dest && dest !== 'clinic' && (called || dest === 'us')
  const pick = (d: Dest) => { setDest(d); setCalled(false); setSent(false) }
  const advice = !dest ? 'Pick where he goes. A place that cannot treat a heart attack is never suggested.'
    : dest === 'th' ? 'Good choice for him. Call their heart lab first so they are ready.'
    : dest === 'us' ? 'Possible, but our ICU is full. You would need to find him a bed, and a heart lab tomorrow.'
    : 'This clinic cannot treat him. Pick another.'

  return (
    <>
      <nav className="text-sm"><Link to="/emergency" className="font-semibold text-indigo">← Emergency</Link></nav>
      <header className="flex flex-col gap-1">
        <p className="sub text-sm">Live from AMB-2 · Tunde Adeyemi, 71 · arrest at 14:16, pulse back 14:27</p>
        <h1 className="font-display text-[30px] font-bold">Where should he go?</h1>
      </header>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <div className="flex flex-col gap-5">
          <section aria-label="Video from the van" className="flex flex-wrap items-center gap-4 rounded-3xl bg-indigo-deep p-5 text-white">
            <div className="relative h-24 w-24 flex-none" role="img" aria-label="41 minutes since the pain started">
              <svg viewBox="0 0 50 50" className="h-full w-full -rotate-90"><circle cx="25" cy="25" r="22" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="5" /><circle cx="25" cy="25" r="22" fill="none" stroke="#E0782F" strokeWidth="5" strokeDasharray={`${(41 / 60) * 138.2} 138.2`} strokeLinecap="round" /></svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-2xl font-bold">41</span><span className="text-[10px] text-[#C9D2F5]">min since<br />the pain</span></span>
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <p className="font-semibold">Grace Obi · paramedic · in the van</p>
              <p className="text-sm text-[#C9D2F5]">3G · voice clear, video low</p>
              <dl className="mt-2 flex gap-5 font-mono">
                <div><dt className="text-xs text-[#C9D2F5]">Pulse</dt><dd className="text-xl">102</dd></div>
                <div><dt className="text-xs text-[#C9D2F5]">BP</dt><dd className="text-xl">104/68</dd></div>
                <div><dt className="text-xs text-[#C9D2F5]">Oxygen</dt><dd className="text-xl">96%</dd></div>
              </dl>
            </div>
          </section>
          <Panel label="ECG from the van">
            <Title right={<span className="sub font-mono text-xs">14:30 · lead II</span>}>ECG photo from the van</Title>
            <svg viewBox="0 0 350 56" role="img" aria-label="ECG strip with raised ST segments" className="w-full rounded-xl bg-[repeating-linear-gradient(0deg,#FBE9E7,#FBE9E7_1px,#FFF_1px,#FFF_8px),repeating-linear-gradient(90deg,#FBE9E7,#FBE9E7_1px,#FFF_1px,#FFF_8px)]">
              <path d={ECG} fill="none" stroke="#12142B" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            <div className="flex flex-col gap-1.5 rounded-2xl bg-[#F4F0FD] p-3.5">
              <AiTag>AI READ</AiTag>
              <p className="text-[15px]">ST raised in II, III and aVF. Looks like a heart attack at the bottom of the heart. You decide.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={agree ? btn.done : btn.primary} onClick={() => setAgree(!agree)}>{agree ? '✓ Agreed 14:32 · heart attack' : 'I agree'}</button>
              <button type="button" className={btn.secondary} onClick={() => setMore(!more)}>{more ? '✓ Asked for another strip' : 'Not sure, send another'}</button>
            </div>
          </Panel>
        </div>
        <Panel label="Who can treat a heart attack now">
          <Title right={<span className="sub text-xs">live from partner hospitals</span>}>Who can treat a heart attack now</Title>
          <div role="radiogroup" aria-label="Where he goes" className="flex flex-col gap-2">
            {PLACES.map((h) => (
              <button key={h.key} type="button" role="radio" aria-checked={dest === h.key} onClick={() => pick(h.key)}
                className={`flex flex-col gap-2 rounded-2xl border-[1.5px] p-3.5 text-left ${dest === h.key ? 'border-indigo bg-[#EEF0FB]' : 'border-line bg-white'} ${h.key === 'clinic' ? 'opacity-60' : ''}`}>
                <span className="flex items-baseline justify-between gap-2"><span className="font-semibold text-ink">{h.name}</span><span className="font-mono text-sm text-ink">{h.mins}</span></span>
                <span className="flex flex-wrap gap-1.5">{h.caps.map(([t, ok]) => <span key={t} className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? 'bg-safe text-[#1E6B43]' : 'bg-[#FBE4E2] text-alarm'}`}>{ok ? '✓' : '✗'} {t}</span>)}</span>
                {(dest === h.key || h.key === 'th') && <span className="text-[13px] text-muted">{h.key === 'th' && <><AiTag>AI PICK</AiTag> </>}{h.note}</span>}
              </button>
            ))}
          </div>
          <Note tone={!dest ? 'muted' : dest === 'th' ? 'safe' : dest === 'us' ? 'kola' : 'alarm'}>{advice}</Note>
          <div className="flex flex-col gap-2">
            {dest !== 'us' && <button type="button" disabled={!dest || dest === 'clinic'} className={called ? btn.done : btn.secondary} onClick={() => setCalled(!called)}>{called ? '✓ Dr Nnamdi Ude said yes · lab 15:00' : 'Call their heart lab'}</button>}
            <button type="button" disabled={!canSend} className={sent ? btn.done : btn.primary} onClick={() => setSent(!sent)}>{sent ? '✓ Route changed 14:35' : dest === 'us' ? 'Bring him to us' : 'Send AMB-2 there'}</button>
          </div>
          {sent && <p className="sub text-[13px]">Grace sees the new route. His family, who follow the van in the app, see where he is going and why.</p>}
        </Panel>
      </div>
    </>
  )
}

const VanLinkPage = () => (isLive ? <VanLinkLive /> : <VanLinkDemo />)

export default VanLinkPage
