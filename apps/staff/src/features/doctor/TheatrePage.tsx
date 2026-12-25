import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { AiTag, PageHead, Panel, Title } from '../../components/ui'
import { btn } from '../../components/styles'
import { HMO } from '../../lib/demo/data'
import { clock, dayLabel } from '../../lib/time'
import { isLive } from '../../lib/config'
import TheatreLive from './live/TheatreLive'

type Kind = 'done' | 'now' | 'plan' | 'red'
type Case = { id: string; room: 0 | 1; s: number; e: number; title: string; who: string; kind: Kind; ok: number[]; money: string }
const CHECKS = ['Consent signed', 'Nothing to eat since midnight', 'Blood group and match', 'Allergy band on', 'Anaesthetist has seen them', 'Site marked']
const CASES: Case[] = [
  { id: 'hernia', room: 0, s: 8, e: 10, title: 'Hernia repair', who: 'Musa Ibrahim, 41 · Dr Ibe · Dr Yakubu (anaesthetist)', kind: 'done', ok: [1, 1, 1, 1, 1, 1], money: 'Paid in full before the day. Finished 10:05, back on Ward 1.' },
  { id: 'gall', room: 0, s: 12, e: 14.5, title: 'Gallbladder removal', who: 'Amaka Eze, 47 · Dr Ibe · Dr Yakubu', kind: 'now', ok: [1, 1, 1, 1, 1, 1], money: `${HMO} approved. Started 12:05, running.` },
  { id: 'emerg', room: 0, s: 15, e: 16.5, title: 'Leg wound, emergency', who: 'Unknown man, about 30 · Dr Ibe · anaesthetist on call', kind: 'red', ok: [0, 1, 1, 1, 0, 1], money: 'Emergency: no deposit asked. The bill opens after.' },
  { id: 'cs', room: 1, s: 9, e: 10, title: 'C-section', who: 'Hauwa Musa, 29 · Dr Adamu · Dr Yakubu', kind: 'done', ok: [1, 1, 1, 1, 1, 1], money: "Paid. Mother and baby on the women's ward." },
  { id: 'halima', room: 1, s: 16, e: 17.5, title: 'Pacemaker fitting', who: 'Halima Yusuf, 63 · Ward 2, bed 4 · Dr Okafor · Dr Yakubu', kind: 'plan', ok: [1, 1, 1, 1, 0, 1], money: `Quote ₦1,850,000 · ${HMO} approved ₦1,500,000 · family paid the ₦350,000 deposit.` },
]
const STYLE: Record<Kind, [string, string, string]> = {
  done: ['Done', 'bg-mist text-muted', 'bg-[#E1E4EF] text-muted'],
  now: ['In theatre now', 'bg-safe text-[#1E6B43]', 'bg-indigo text-white'],
  plan: ['Waiting · 5 of 6 checks', 'bg-[#FCE9DC] text-[#8A3F0E]', 'border-[1.5px] border-indigo bg-white text-indigo'],
  red: ['Emergency · 4 of 6 checks', 'bg-[#FBE4E2] text-alarm', 'bg-alarm text-white'],
}
const START = 8
const END = 18
const NOW_H = 14 + 20 / 60

const TheatreDemo = () => {
  const confirm = useConfirm()
  const [sel, setSel] = useState('halima')
  const [moved, setMoved] = useState(false)
  const cases = CASES.map((c) => (c.id === 'emerg' && moved ? { ...c, room: 1 as const, s: 14.5, e: 16 } : c))
  const c = cases.find((x) => x.id === sel)!
  const pos = (h: number) => `${((h - START) / (END - START)) * 100}%`

  return (
    <>
      <PageHead kicker={`${dayLabel()} · 2 theatres · first floor`} title="Theatre" right={<Link to="/theatre/book" className={btn.primary}>Book a surgery</Link>} />
      <section aria-label="Theatre list" className="panel overflow-x-auto p-5">
        <div className="min-w-[720px]">
          <div className="relative ml-24 h-5 font-mono text-[11px]">
            {[8, 10, 12, 14, 16, 18].map((h) => <span key={h} className="sub absolute -translate-x-1/2" style={{ left: pos(h) }}>{String(h).padStart(2, '0')}</span>)}
          </div>
          {(['Theatre 1', 'Theatre 2'] as const).map((name, room) => (
            <div key={name} className="flex items-center gap-2 py-1.5">
              <p className="w-22 flex-none text-sm font-semibold">{name}</p>
              <div className="relative h-16 flex-1 rounded-xl bg-desk">
                {cases.filter((x) => x.room === room).map((x) => (
                  <button key={x.id} type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)}
                    className={`absolute top-1 bottom-1 flex flex-col overflow-hidden rounded-lg px-2 text-left text-xs ${STYLE[x.kind][2]} ${sel === x.id ? 'ring-3 ring-kola' : ''}`}
                    style={{ left: pos(x.s), width: `calc(${((x.e - x.s) / (END - START)) * 100}% - 4px)` }}>
                    <span className="truncate pt-1.5 font-semibold">{x.title}</span><span className="truncate opacity-85">{clock(x.s)} · {x.who.split(' · ')[0]}</span>
                  </button>
                ))}
                <span aria-hidden="true" className="absolute -top-1 -bottom-1 w-0.5 bg-kola" style={{ left: pos(NOW_H) }} />
              </div>
            </div>
          ))}
          <p className="sub mt-2 ml-24 flex flex-wrap gap-4 text-xs"><span>Grey: done</span><span>Indigo: planned</span><span>Red: emergency</span><span>Orange line: now, 14:20</span></p>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel label={c.title}>
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-display text-xl font-bold">{c.title}</p><p className="sub text-sm">{c.who}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${STYLE[c.kind][1]}`}>{STYLE[c.kind][0]}</span></div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {CHECKS.map((k, i) => (
              <li key={k} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${c.ok[i] ? 'bg-safe text-[#1E4D33]' : 'bg-[#FBE4E2] text-[#7A1A14]'}`}>
                <span aria-hidden="true" className="font-bold">{c.ok[i] ? '✓' : '!'}</span>{k}<span className="sr-only">{c.ok[i] ? ', done' : ', not done'}</span>
              </li>
            ))}
          </ul>
          <p className="text-[15px]">{c.money}</p>
          <p className="sub text-[13px]">No surgery starts until every check is green. Emergencies skip the money check, never the safety checks.</p>
        </Panel>
        <div className="flex flex-col gap-5">
          <Panel label="Theatre 1 may run late">
            <Title right={<AiTag>AI GUESS</AiTag>}>Theatre 1 may run late</Title>
            <p className="text-[15px]">Gallbladder cases with Dr Ibe usually run 40 min over. This one may end near 15:10, so the 15:00 emergency would start late.</p>
            <button type="button" className={moved ? btn.done : btn.secondary} onClick={async () => { if (moved || await confirm({ title: 'Move the emergency to Theatre 2?', body: 'Theatre 2\'s team is told.', yes: 'Move it' })) { setMoved(!moved) } }}>{moved ? '✓ Moved to Theatre 2, 14:30 · Undo' : 'Move the emergency to Theatre 2, 14:30'}</button>
          </Panel>
          <Panel label="After surgery today">
            <Title right={<span className="sub text-xs">families get a message at each step</span>}>After surgery today</Title>
            <ul className="flex flex-col gap-2.5 text-sm">
              <li><p className="font-semibold">Musa Ibrahim, 41 <span className="sub font-normal">· Hernia repair, 08:00</span></p><p className="sub">Back on Ward 1 · eating · home tomorrow</p></li>
              <li><p className="font-semibold">Hauwa Musa, 29 <span className="sub font-normal">· C-section, 09:00 · baby girl, 3.1 kg</span></p><p className="sub">Both on the women's ward · first feed done</p></li>
              <li><p className="font-semibold">Amaka Eze, 47</p><p className="sub">In Theatre 1 now · recovery bed 2 is ready for about 15:00</p></li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  )
}

const TheatrePage = () => (isLive ? <TheatreLive /> : <TheatreDemo />)

export default TheatrePage
