import { useState } from 'react'
import { naira, useConfirm } from '@ilera/ui'
import { btn, inputCls } from '../../components/styles'
import { Avatar, Note, PageHead, Panel, Pill, Title } from '../../components/ui'
import { isLive } from '../../lib/config'
import CollectLive from './live/CollectLive'

type Pick = { id: string; pro: 'her' | 'him'; name: string; ini: string; rx: string; dob: string; pay: { ok: boolean; text: string }; items: Array<[string, string, string]>; lines: string[]; lang: string; flag?: string }
const PICKS: Pick[] = [
  { id: 'chiamaka', pro: 'her', name: 'Chiamaka Eze', ini: 'CE', rx: 'RX-3381', dob: '03 · 04 · 1991', pay: { ok: true, text: `✓ Paid 11:06 · ${naira(1500)} + HMO ${naira(3000)}` },
    items: [['Amlodipine 10 mg · 30 tablets', 'New dose. Was 5 mg.', 'Bag 1'], ['Atorvastatin 20 mg · 30 tablets', 'Same as before', 'Bag 1']],
    lines: ['Amlodipine is now 10 mg. One tablet every morning.', 'Atorvastatin: one tablet every night, same as before.', 'Feeling dizzy when you stand? Call the pharmacy.'], lang: 'Igbo' },
  { id: 'rukayat', pro: 'her', name: 'Rukayat Sule', ini: 'RS', rx: 'RX-3395', dob: '19 · 08 · 1966', pay: { ok: true, text: '✓ Covered by HMO' },
    items: [['Bisoprolol 2.5 mg · 30 tablets', 'New', 'Bag 1'], ['Aspirin 75 mg · 30 tablets', 'New', 'Bag 1'], ['Atorvastatin 20 mg · 30 tablets', 'New', 'Bag 1']],
    lines: ['Bisoprolol and aspirin: one of each every morning.', 'Atorvastatin: one tablet every night.', 'Chest pain or very slow pulse? Come back to the hospital.'], lang: 'Yoruba' },
  { id: 'tunde', pro: 'him', name: 'Tunde Bakare', ini: 'TB', rx: 'RX-3388', dob: '11 · 02 · 1979', pay: { ok: false, text: `Not paid · ${naira(6200)}` },
    items: [['Lisinopril 10 mg · 30 tablets', 'New', 'Bag 1']], lines: ['One tablet every morning.', 'A dry cough can happen. Tell your doctor if it does.'], lang: 'Yoruba', flag: 'He can pay here by card, transfer or cash, or ask his HMO.' },
  { id: 'ngozi', pro: 'her', name: 'Ngozi Obi', ini: 'NO', rx: 'RX-3351', dob: '27 · 06 · 1970', pay: { ok: true, text: '✓ Paid yesterday' },
    items: [['Glyceryl trinitrate spray', 'For chest pain', 'Bag 1']], lines: ['One spray under the tongue for chest pain.', 'No better in 5 minutes? Call the emergency line, 112.'], lang: 'Igbo' },
  { id: 'danjuma', pro: 'him', name: 'Danjuma Audu', ini: 'DA', rx: 'RX-3302', dob: '05 · 10 · 1984', pay: { ok: true, text: '✓ Covered by HMO' },
    items: [['Metformin 500 mg · 60 tablets', 'Same as before', 'Bag 1']], lines: ['One tablet twice a day, with food.'], lang: 'Hausa', flag: 'Waiting 5 days. It goes back to the shelf after 7.' },
]

// The window: scan the pickup code, check who it is, explain, hand over.
const CollectDemo = () => {
  const confirm = useConfirm()
  const [sel, setSel] = useState('chiamaka')
  const [lang, setLang] = useState<'en' | 'local'>('en')
  const [done, setDone] = useState<Record<string, string>>({})
  const [paid, setPaid] = useState<Record<string, boolean>>({})
  const [nudged, setNudged] = useState<Record<string, boolean>>({})
  const [code, setCode] = useState('')
  const p = PICKS.find((x) => x.id === sel)!
  const isPaid = p.pay.ok || paid[p.id]
  const at = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit' }).format(new Date())
  const find = () => { const hit = PICKS.find((x) => x.rx.toLowerCase() === code.trim().toLowerCase() || x.rx.slice(3) === code.trim()); if (hit) { setSel(hit.id); setCode('') } }

  return (
    <>
      <PageHead kicker="Ground floor window · 5 ready" title="Collection desk" />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.3fr]">
        <div className="flex flex-col gap-5">
          <Panel label="Scan the pickup code">
            <Title>Scan the pickup code</Title>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); find() }}>
              <input aria-label="Pickup code or RX number" className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Or type the RX number, e.g. 3395" />
              <button className={btn.small + ' h-auto'}>Find</button>
            </form>
          </Panel>
          <Panel label="Ready, not collected">
            <Title>Ready, not collected</Title>
            <ul className="flex flex-col gap-1.5">
              {PICKS.map((x) => (
                <li key={x.id}>
                  <button type="button" aria-pressed={sel === x.id} onClick={() => { setSel(x.id); setLang('en') }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${sel === x.id ? 'bg-accent-soft' : 'hover:bg-desk'}`}>
                    <span className="flex-1 font-semibold">{x.name}</span>
                    {done[x.id] ? <Pill tone="safe">Collected</Pill> : !x.pay.ok && !paid[x.id] ? <Pill tone="kola">Not paid · {naira(6200)}</Pill> : x.id === 'danjuma' ? <Pill tone="kola">Waiting 5 days</Pill> : <span className="sub font-mono text-[13px]">{x.rx}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
        <Panel label={p.name} className="self-start">
          <div className="flex items-center gap-3">
            <Avatar ini={p.ini} size={44} />
            <div className="flex flex-1 flex-col"><p className="font-display text-xl font-bold">{p.name}</p><p className="sub text-sm">Ask {p.pro}: date of birth · <span className="font-mono text-ink">{p.dob}</span></p></div>
          </div>
          <span className={`self-start rounded-lg px-2.5 py-1 text-sm font-semibold ${isPaid ? 'bg-safe text-[#1E6B43]' : 'bg-[#FCE9DC] text-[#8A3F0E]'}`}>{isPaid && !p.pay.ok ? `✓ Paid ${at()}` : p.pay.text}</span>
          <ul className="flex flex-col divide-y divide-rule rounded-2xl bg-desk px-3.5">
            {p.items.map(([d, n, bag]) => <li key={d} className="flex flex-wrap items-center gap-2 py-2.5"><span className="flex flex-1 flex-col"><span className="font-semibold">{d}</span><span className={`text-[13px] ${n.startsWith('New dose') ? 'font-semibold text-[#8A3F0E]' : 'sub'}`}>{n}</span></span><span className="chip rounded px-1.5 text-xs">{bag}</span></li>)}
          </ul>
          {p.flag && <Note tone="kola">{p.flag}</Note>}
          <div className="flex items-center gap-2">
            <Title>Tell {p.name.split(' ')[0]}</Title>
            <div role="radiogroup" aria-label="Language" className="ml-auto flex gap-1 rounded-xl bg-desk p-1">
              {([['en', 'English'], ['local', p.lang]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={lang === k} onClick={() => setLang(k)} className={`h-8 rounded-lg px-3 text-[13px] ${lang === k ? 'bg-accent font-semibold text-white' : 'sub'}`}>{l}</button>)}
            </div>
          </div>
          <ol className="flex flex-col gap-2">
            {p.lines.map((t, i) => <li key={t} className="flex gap-3 text-[15px]"><span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{i + 1}</span>{lang === 'en' ? t : `[${p.lang.toUpperCase()}: ${t}]`}</li>)}
          </ol>
          <p className="sub text-[13px]">{lang === 'en' ? `The same words are on ${p.name.split(' ')[0]}'s phone.` : `${p.lang} text to be written and checked by a native speaker.`}</p>
          {!isPaid ? (
            <button type="button" className={btn.primary} onClick={async () => { if (await confirm({ title: `Take ${naira(6200)} now?`, body: 'Only take it once the money has reached you.', yes: 'Take payment' })) { setPaid({ ...paid, [p.id]: true }) } }}>Take payment · {naira(6200)}</button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {p.id === 'danjuma' && !done[p.id] && <button type="button" className={nudged[p.id] ? btn.done : btn.secondary} onClick={() => setNudged({ ...nudged, [p.id]: !nudged[p.id] })}>{nudged[p.id] ? '✓ Reminder sent' : 'Text him a reminder'}</button>}
              <button type="button" className={`${done[p.id] ? btn.done : btn.primary} flex-1`} onClick={async () => { if (done[p.id] || await confirm({ title: 'Hand over the medicines?', body: 'This records who collected them, and when.', yes: 'Hand over' })) { const n = { ...done }; if (n[p.id]) delete n[p.id]; else n[p.id] = at(); setDone(n) } }}>{done[p.id] ? `✓ Collected · ${done[p.id]}` : 'Hand over and mark collected'}</button>
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}

const CollectPage = () => (isLive ? <CollectLive /> : <CollectDemo />)

export default CollectPage
