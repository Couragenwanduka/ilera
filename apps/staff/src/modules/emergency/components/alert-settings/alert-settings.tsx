import { useState } from 'react'
import { PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import AlertsLive from './alert-settings-live'

const STEPS = ['Alert on their phone, through silent', 'Phone call to them', 'Ward speaker calls their name', 'The next doctor on duty is called']
const WARDS: Array<[string, string | null]> = [['Emergency', null], ['Intensive care', null], ['Ward 1 · General', 'w1'], ['Ward 2 · Heart', 'w2'], ['Children', 'kids']]
const LANGS = ['English', 'Hausa', 'Yorùbá', 'Igbo']
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// How an emergency page climbs if the doctor doesn't answer, and what the ward speakers say.
const AlertsDemo = () => {
  const [t, setT] = useState([0, 30, 60, 120])
  const [quiet, setQuiet] = useState<Record<string, boolean>>({ w2: true, kids: true })
  const [kind, setKind] = useState<'ai' | 'own'>('ai')
  const [langs, setLangs] = useState(['English', 'Hausa'])
  const [rec, setRec] = useState(0)
  const [playing, setPlaying] = useState(false)
  const nudge = (i: number, d: number) => { const n = [...t]; const lo = n[i - 1] + 15, hi = i < 3 ? n[i + 1] - 15 : 600; n[i] = Math.min(hi, Math.max(lo, n[i] + d)); setT(n) }
  const pickLang = (l: string) => { const on = langs.includes(l); setLangs(on ? (langs.length > 1 ? langs.filter((x) => x !== l) : langs) : [...langs, l]) }
  const sample = `Dr Okafor, emergency, resus bay. Dr Okafor, emergency, resus bay.${kind === 'ai' && langs.length > 1 ? ` Then in ${langs.slice(1).join(', ')}.` : ''}`

  return (
    <>
      <PageHead kicker="How Ìlera gets a doctor's attention in an emergency" title="Alerts and speakers" />
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Panel label="If the doctor does not answer">
            <Title>If the doctor does not answer</Title>
            <ol className="flex flex-col gap-2">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-3 rounded-2xl bg-desk p-3">
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">{i + 1}</span>
                  <span className="flex-1 text-[15px]">{s}</span>
                  <span className="flex items-center gap-1">
                    <button type="button" aria-label={`Sooner: ${s}`} className={`h-8 w-8 rounded-lg border border-line bg-white ${i === 0 ? 'invisible' : ''}`} onClick={() => nudge(i, -15)}>−</button>
                    <span className="w-12 text-center font-mono text-sm">{i === 0 ? 'now' : fmt(t[i])}</span>
                    <button type="button" aria-label={`Later: ${s}`} className={`h-8 w-8 rounded-lg border border-line bg-white ${i === 0 ? 'invisible' : ''}`} onClick={() => nudge(i, 15)}>+</button>
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel label="Ward speakers">
            <Title right={<span className="sub text-xs">Quiet means 22:00 to 06:00</span>}>Ward speakers</Title>
            <ul className="flex flex-col divide-y divide-rule">
              {WARDS.map(([n, k]) => { const on = k ? !!quiet[k] : false; return (
                <li key={n} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold">{n}</span>
                  {k ? <button type="button" role="switch" aria-checked={on} aria-label={`${n} quiet at night`} onClick={() => setQuiet({ ...quiet, [k]: !on })} className={`h-9 rounded-xl px-3 text-sm font-semibold ${on ? 'bg-accent text-white' : 'border border-line bg-white'}`}>{on ? 'Quiet at night' : 'On all night'}</button>
                    : <span className="rounded-xl bg-[#FFF3E8] px-3 py-1.5 text-sm font-semibold text-[#8A3A0C]">Always on</span>}
                </li>
              ) })}
            </ul>
          </Panel>
        </div>
        <Panel label="The speaker voice" className="self-start">
          <Title>The speaker voice</Title>
          <div role="radiogroup" aria-label="Voice" className="flex gap-2">
            {([['ai', 'AI voice', 'Ready now, 4 languages'], ['own', 'Our own voice', 'Recorded by your staff']] as const).map(([k, l, s]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setPlaying(false) }} className={`flex flex-1 flex-col rounded-xl px-3 py-2.5 text-left text-sm ${kind === k ? 'bg-accent text-white' : 'border border-line bg-white'}`}><span className="font-semibold">{l}</span><span className="opacity-80">{s}</span></button>)}
          </div>
          {kind === 'ai' ? (<>
            <p className="text-sm font-semibold">Languages it speaks, in this order</p>
            <div className="flex flex-wrap gap-2">{LANGS.map((l) => { const on = langs.includes(l); return <button key={l} type="button" role="checkbox" aria-checked={on} onClick={() => pickLang(l)} className={`h-9 rounded-xl px-3 text-sm font-semibold ${on ? 'bg-accent text-white' : 'border border-line bg-white'}`}>{on ? `${langs.indexOf(l) + 1} · ` : ''}{l}</button> })}</div>
          </>) : (<>
            <p className="sub text-sm">A staff member reads 12 short lines once. Ìlera joins them with each doctor's name.</p>
            <span className="h-2 rounded-full bg-mist"><span className="block h-full rounded-full bg-accent" style={{ width: `${(rec / 12) * 100}%` }} /></span>
            <p className="text-sm" role="status">{rec >= 12 ? '✓ All 12 lines recorded · Nurse Bisi' : `${rec} of 12 lines recorded`}</p>
            <button type="button" className="h-10 self-start rounded-xl border border-line bg-white px-3 text-sm font-semibold" onClick={() => setRec(rec >= 12 ? 0 : rec + 4)}>{rec >= 12 ? 'Record again' : 'Record next line'}</button>
          </>)}
          <div className="flex flex-col gap-2 rounded-2xl bg-desk p-4">
            <p className="sub text-xs font-semibold">What the ward hears</p>
            <p className="text-[15px]">"{sample}"</p>
            <button type="button" aria-pressed={playing} className="h-10 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-white" onClick={() => setPlaying(!playing)}>{playing ? '■ Playing…' : '▶ Play a sample'}</button>
          </div>
          <p className="sub text-[13px]">A speaker never says a patient's name or illness. Only the doctor, the place and how urgent.</p>
        </Panel>
      </div>
    </>
  )
}

const AlertsPage = () => (isLive ? <AlertsLive /> : <AlertsDemo />)

export default AlertsPage
