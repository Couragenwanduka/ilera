import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import SafetyLive from './safety-live'

const STATS: Array<[string, string]> = [['38', 'checked today'], ['2', 'clashes caught'], ['3 min', 'usual doctor reply'], ['1', 'waiting for a doctor']]
const CHECKS: Array<[string, string]> = [['Allergies', 'No clash now'], ['Other medicines', 'None on file'], ['Dose', 'Right for 74 kg'], ['In stock', '45 tablets']]
const STORY: Array<[string, string]> = [['11:24', 'Clash found: penicillin allergy'], ['11:26', 'You asked Dr Okafor'], ['11:29', 'She changed it to azithromycin'], ['11:30', 'Checked again, all clear']]

// Every prescription is checked before anyone prepares it. Patients only see it after it passes.
const SafetyDemo = () => {
  const confirm = useConfirm()
  const [sent, setSent] = useState(false)
  return (
    <>
      <PageHead kicker="Every prescription is checked before it's prepared" title="Safety checks" />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(([n, l], i) => <div key={l} className="panel p-4"><dd className={`font-display text-[28px] font-bold ${i === 3 && !sent ? 'text-[#8A3F0E]' : ''}`}>{i === 3 && sent ? '0' : n}</dd><dt className="sub text-sm">{l}</dt></div>)}
      </dl>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="Bola Adeyemi, RX-3390">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="font-display text-2xl font-bold">Bola Adeyemi</p><p className="sub text-sm">29 · M · 74 kg · <span className="font-semibold text-alarm">allergic to penicillin</span></p></div>
            <span className="chip rounded-lg px-2 py-0.5 font-mono text-sm">RX-3390</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col gap-1 rounded-2xl bg-[#FBE4E2] p-4 text-[#7A1A14]">
              <p className="text-xs font-semibold">First version · 11:24</p>
              <p className="font-semibold line-through decoration-2">Amoxicillin 500 mg</p><p className="text-sm">3 times a day, 7 days</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><span aria-hidden="true">✕</span>It's a penicillin</p>
            </div>
            <div className="flex flex-col gap-1 rounded-2xl bg-safe p-4 text-[#1E4D33]">
              <p className="text-xs font-semibold">Changed by Dr Okafor · 11:29</p>
              <p className="font-semibold">Azithromycin 500 mg</p><p className="text-sm">Once a day, 3 days</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold"><span aria-hidden="true">✓</span>All checks pass</p>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {CHECKS.map(([h, t]) => <li key={h} className="flex flex-col rounded-xl bg-desk p-3"><span className="text-sm font-semibold"><span aria-hidden="true" className="text-[#1E6B43]">✓ </span>{h}</span><span className="sub text-[13px]">{t}</span></li>)}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Link to="/pharmacy/messages" className={btn.secondary}>See the conversation</Link>
            <button type="button" className={`${sent ? btn.done : btn.primary} flex-1`} onClick={async () => { if (sent || await confirm({ title: 'Send this to preparing?', body: 'The pharmacy starts making it up now.', yes: 'Send it' })) { setSent(!sent) } }}>{sent ? '✓ In Preparing · 11:31' : 'Send to preparing'}</button>
          </div>
        </Panel>
        <Panel label="How it went" className="self-start">
          <Title>How it went</Title>
          <ol className="flex flex-col gap-2.5 border-l-2 border-mist pl-3">
            {STORY.map(([t, x]) => <li key={t} className="text-[15px]"><span className="font-mono text-xs text-muted">{t}</span> · {x}</li>)}
          </ol>
          <p className="rounded-xl bg-accent-soft p-3 text-sm">Bola never saw the first version. Patients only see a medicine after it passes.</p>
        </Panel>
      </div>
    </>
  )
}

const SafetyPage = () => (isLive ? <SafetyLive /> : <SafetyDemo />)

export default SafetyPage
