import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '@/components/styles'
import { PageHead, Panel, Title } from '@/components/ui'
import { isLive } from '@/lib/config'
import LookBackLive from './look-back-live'

const LEGS = [
  { mins: 20, label: 'Waited at home', tone: 'bg-kola' }, { mins: 3, label: 'Call to van out', tone: 'bg-teal' },
  { mins: 12, label: 'Van to the gate', tone: 'bg-teal' }, { mins: 9, label: 'On scene', tone: 'bg-alarm' },
  { mins: 23, label: 'To the heart lab', tone: 'bg-teal' }, { mins: 3, label: 'Door to lab', tone: 'bg-teal' },
]
const TICKS = ['13:50', '14:10', '14:13', '14:25', '14:34', '14:57', '15:00']
const LESSONS = [
  { mins: '20 min', h: 'The family waited 20 min before calling', t: 'Bola told the crew they feared the bill and the police. Most families in our area say the same.', btn: 'Add "It is free" to the SMS tips' },
  { mins: '4 min', h: 'Abakpa Rd flood was not on the map for the first job', t: 'Reported by AMB-3 at 14:11. The same road floods every rainy Saturday.', btn: 'Flag it on rainy days' },
  { mins: '11 min', h: 'Our ICU was full, so he went further', t: 'Right choice, but we lose heart patients to the Teaching hospital every week.', btn: 'Send to the admin' },
]
const RIGHT = ['CPR started 9 s after "E no dey breathe"', 'Gate photo saved 4 min finding the house', 'ECG seen by a doctor before the van moved', 'No second trip: the right hospital first']
const GOAL = 90

// Looking back at one job, to learn where the minutes went.
const LookBackDemo = () => {
  const confirm = useConfirm()
  const [did, setDid] = useState<Record<number, boolean>>({})
  const [claimed, setClaimed] = useState(false)
  const total = LEGS.reduce((n, l) => n + l.mins, 0)

  return (
    <>
      <PageHead kicker="Job J-2041 · Tunde Adeyemi, 71 · looked back by the ambulance team" title="70 minutes from pain to heart lab. He lived."
        right={<Link to="/nurse/ambulance" className={btn.secondary + ' h-10! text-sm'}>Replay in control room</Link>} />
      <Panel label="Where the minutes went">
        <Title right={<span className="sub text-xs">Goal for a heart attack: heart lab within {GOAL} min of the pain</span>}>Where the minutes went</Title>
        <div className="relative pt-2">
          <div className="flex h-12 overflow-hidden rounded-xl" role="img" aria-label={LEGS.map((l) => `${l.label} ${l.mins} min`).join(', ')}>
            {LEGS.map((l) => <span key={l.label} className={`${l.tone} flex items-center justify-center border-r-2 border-white text-[11px] font-semibold text-white last:border-0`} style={{ width: `${(l.mins / GOAL) * 100}%` }}>{l.mins}</span>)}
          </div>
          <span aria-hidden="true" className="absolute top-0 bottom-0 w-0.5 bg-ink" style={{ left: '100%' }} />
          <span className="absolute -top-1 right-0 text-[10px] font-semibold">90</span>
          <span className="sub absolute text-[11px]" style={{ left: `${(26 / GOAL) * 100}%` }}>↑ Collapsed 14:16</span>
        </div>
        <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {LEGS.map((l, i) => <li key={l.label} className="flex items-center gap-2"><span className={`h-3 w-3 flex-none rounded ${l.tone}`} /><span><span className="font-mono text-xs">{TICKS[i]}</span> {l.label} · {l.mins} min</span></li>)}
        </ul>
        <p className="sub text-sm">{total} minutes in all, {GOAL - total} under the goal.</p>
      </Panel>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="What to change">
          <Title>What to change</Title>
          <ul className="flex flex-col gap-3">
            {LESSONS.map((l, i) => (
              <li key={l.h} className="flex flex-wrap items-start gap-3 rounded-2xl bg-desk p-3.5">
                <span className={`rounded-lg px-2 py-1 font-mono text-xs font-semibold ${i === 0 ? 'bg-kola text-[#12142B]' : 'bg-mist text-ink'}`}>{l.mins}</span>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{l.h}</span><span className="sub text-[13px]">{l.t}</span></span>
                <button type="button" className={did[i] ? btn.done + ' h-9! text-sm' : btn.small} onClick={() => setDid({ ...did, [i]: !did[i] })}>{did[i] ? '✓ Done' : l.btn}</button>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="What went right">
            <Title>What went right</Title>
            <ul className="flex flex-col gap-1.5 text-[15px]">{RIGHT.map((r) => <li key={r} className="flex gap-2"><span aria-hidden="true" className="text-teal">✓</span>{r}</li>)}</ul>
          </Panel>
          <Panel label="Record">
            <dl className="flex flex-col divide-y divide-rule text-sm">
              <div className="flex justify-between py-2"><dt>Call recording</dt><dd>6:40 · Pidgin + English</dd></div>
              <div className="flex justify-between py-2"><dt>Trip fee</dt><dd>Paid by NEMSAS, not the family</dd></div>
              <div className="flex justify-between py-2"><dt>Location data</dt><dd>Deleted after 24 hours</dd></div>
            </dl>
            <button type="button" className={claimed ? btn.done : btn.primary} onClick={async () => { if (claimed || await confirm({ title: 'Send the NEMSAS claim?', body: 'It goes to NEMSAS to pay for this emergency.', yes: 'Send claim' })) { setClaimed(!claimed) } }}>{claimed ? '✓ NEMSAS claim sent' : 'Send NEMSAS claim'}</button>
          </Panel>
        </div>
      </div>
    </>
  )
}

const LookBackPage = () => (isLive ? <LookBackLive /> : <LookBackDemo />)

export default LookBackPage
