import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '../../components/styles'
import { Note, PageHead, Panel, Pill, Title } from '../../components/ui'
import { dayLabel } from '../../lib/time'
import { isLive } from '../../lib/config'
import QueueLive from './live/QueueLive'

type Rx = { id: string; rx: string; name: string; from: string; tag: string; tone: 'kola' | 'safe' | 'muted'; who: string; steps: string[]; labels: Array<{ drug: string; how: string; qty: string; note?: string }> }
const NEW: Rx[] = [
  { id: 'chiamaka', rx: 'RX-3381', name: 'Chiamaka Eze', from: 'Dr Okafor · 10:58', tag: 'Dose changed', tone: 'kola', who: '34 · F · no allergies · reads Igbo',
    steps: ['Picked from shelf B4', 'Counted 30 tablets', 'Label printed, Igbo on the back', 'Checked by a second person'],
    labels: [{ drug: 'Amlodipine 10 mg', how: 'Take 1 tablet every morning. For blood pressure.', qty: '30 tablets', note: 'New dose. Was 5 mg. Tell her.' }] },
  { id: 'bola', rx: 'RX-3390', name: 'Bola Adeyemi', from: 'Dr Okafor · 11:29', tag: 'Changed, rechecked', tone: 'safe', who: '29 · M · allergic to penicillin',
    steps: ['Picked from shelf A2', 'Counted 3 tablets', 'Label printed', 'Checked by a second person'],
    labels: [{ drug: 'Azithromycin 500 mg', how: 'Take 1 tablet once a day for 3 days. Finish them all.', qty: '3 tablets', note: 'Changed from amoxicillin: he is allergic to penicillin.' }] },
  { id: 'halima', rx: 'RX-3377', name: 'Halima Yusuf', from: 'Ward 2 · 10:21', tag: '2 items', tone: 'muted', who: '63 · F · no allergies · Ward 2, bed 4',
    steps: ['Furosemide from the fridge', 'Metformin from shelf C1', 'Ward labels printed', 'Checked by a second person'],
    labels: [{ drug: 'Furosemide 40 mg injection', how: 'Into a vein, once a day. Check pulse first.', qty: '5 vials' }, { drug: 'Metformin 500 mg', how: '1 tablet twice a day, with food.', qty: '14 tablets' }] },
  { id: 'rukayat', rx: 'RX-3395', name: 'Rukayat Sule', from: 'going home · 09:02', tag: '3 items', tone: 'muted', who: '58 · F · no allergies · reads Yoruba',
    steps: ['Picked 3 medicines', 'Counted 30 days of each', 'Labels printed, Yoruba on the back', 'Checked by a second person'],
    labels: [{ drug: 'Bisoprolol 2.5 mg', how: '1 tablet every morning.', qty: '30 tablets' }, { drug: 'Aspirin 75 mg', how: '1 tablet every morning, after food.', qty: '30 tablets' }, { drug: 'Atorvastatin 20 mg', how: '1 tablet every night.', qty: '30 tablets' }] },
]
const PREPARING = [['Emeka Nwosu', 'RX-3384 · Ward 2 · started 11:10'], ['Ibrahim Musa', 'RX-3386 · Dr Okafor · started 11:20']]
const READY = [['Chiamaka Eze', 'RX-3381'], ['Rukayat Sule', 'RX-3395'], ['Tunde Bakare', 'not paid'], ['Ngozi Obi', 'RX-3351'], ['Danjuma Audu', 'waiting 5 days']]
type Tab = 'new' | 'preparing' | 'ready'

const QueueDemo = () => {
  const confirm = useConfirm()
  const [tab, setTab] = useState<Tab>('new')
  const [sel, setSel] = useState('chiamaka')
  const [done, setDone] = useState<Record<string, boolean[]>>({ chiamaka: [true, true, false, false] })
  const [ready, setReady] = useState<Record<string, boolean>>({})
  const r = NEW.find((x) => x.id === sel)!
  const steps = done[r.id] ?? r.steps.map(() => false)
  const all = steps.every(Boolean)
  const tabs: Array<[Tab, string, number]> = [['new', 'New', 4], ['preparing', 'Preparing', 2], ['ready', 'Ready', 5]]
  const toggle = (i: number) => { setDone({ ...done, [r.id]: steps.map((v, j) => (j === i ? !v : v)) }); setReady({ ...ready, [r.id]: false }) }

  return (
    <>
      <PageHead kicker={<>{dayLabel()} · <span className="font-mono">11:32</span></>} title="Prescriptions" />
      <div role="tablist" aria-label="Prescriptions" className="flex gap-1.5">
        {tabs.map(([k, l, n]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`h-10 rounded-full px-4 text-sm font-semibold ${tab === k ? 'bg-accent text-white' : 'chip'}`}>{l} <span className="ml-1 opacity-80">{n}</span></button>)}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        <ul className="flex flex-col gap-2" role="tabpanel">
          {tab === 'new' && NEW.map((x) => (
            <li key={x.id}>
              <button type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)} className={`panel flex w-full items-center gap-3 p-4 text-left ${sel === x.id ? 'ring-2 ring-accent' : ''}`}>
                <span className="flex flex-1 flex-col"><span className="font-semibold">{x.name}</span><span className="sub text-[13px]"><span className="font-mono">{x.rx}</span> · {x.from}</span></span>
                <Pill tone={ready[x.id] ? 'safe' : x.tone}>{ready[x.id] ? 'Ready' : x.tag}</Pill>
              </button>
            </li>
          ))}
          {tab === 'preparing' && PREPARING.map(([n, s]) => <li key={n} className="panel flex flex-col p-4"><span className="font-semibold">{n}</span><span className="sub text-[13px]">{s}</span></li>)}
          {tab === 'ready' && (<>
            {READY.map(([n, s]) => <li key={n} className="panel flex justify-between p-4"><span className="font-semibold">{n}</span><span className="sub font-mono text-[13px]">{s}</span></li>)}
            <li><Link to="/pharmacy/collect" className="text-sm font-semibold text-accent">Open the collection desk →</Link></li>
          </>)}
        </ul>
        {tab === 'new' && (
          <Panel label={r.name} className="self-start">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><p className="font-display text-2xl font-bold">{r.name}</p><p className="sub text-sm">{r.who}</p></div>
              <span className="chip rounded-lg px-2 py-0.5 font-mono text-sm">{r.rx}</span>
            </div>
            <Title>Get ready</Title>
            <ul className="flex flex-col gap-1.5">
              {r.steps.map((s, i) => (
                <li key={s}>
                  <button type="button" role="checkbox" aria-checked={steps[i]} onClick={() => toggle(i)} className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left ${steps[i] ? 'bg-accent-soft' : 'bg-white ring-1 ring-rule'}`}>
                    <span aria-hidden="true" className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-md text-[13px] font-bold ${steps[i] ? 'bg-accent text-white' : 'border-2 border-line'}`}>{steps[i] ? '✓' : ''}</span>{s}
                  </button>
                </li>
              ))}
            </ul>
            <p className="sub text-xs font-semibold">Label preview</p>
            <div className="flex flex-col gap-2">
              {r.labels.map((l) => (
                <div key={l.drug} className="rounded-2xl border-[1.5px] border-dashed border-line p-3.5">
                  <p className="font-semibold">{l.drug}</p><p className="text-[15px]">{l.how}</p><p className="sub text-[13px]">{l.qty} · {r.name}</p>
                  {l.note && <p className="mt-1.5 text-sm font-semibold text-[#8A3F0E]">{l.note}</p>}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="sub text-sm" role="status">{ready[r.id] ? `${r.name.split(' ')[0]} gets a text: ready to collect.` : all ? 'All done.' : 'Finish the steps first.'}</p>
              <button type="button" disabled={!all} className={`ml-auto ${ready[r.id] ? btn.done : btn.primary}`} onClick={async () => { if (ready[r.id] || await confirm({ title: 'Mark this ready to collect?', body: 'The patient gets a text to come to the window.', yes: 'Mark ready' })) { setReady({ ...ready, [r.id]: !ready[r.id] }) } }}>{ready[r.id] ? '✓ Ready to collect' : 'Mark ready'}</button>
            </div>
          </Panel>
        )}
        {tab !== 'new' && <Note>{tab === 'preparing' ? 'Being prepared by Sani and Ese. Each one is checked by a second person before it goes to Ready.' : 'Patients get a text when their medicines are ready. Bags not collected in 7 days go back to the shelf.'}</Note>}
      </div>
    </>
  )
}

const QueuePage = () => (isLive ? <QueueLive /> : <QueueDemo />)

export default QueuePage
