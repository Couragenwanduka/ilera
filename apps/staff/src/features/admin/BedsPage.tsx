import { useConfirm } from '@ilera/ui'
import { useState } from 'react'
import { Link } from 'react-router'
import { btn } from '../../components/styles'
import { AiTag, Note, PageHead, Panel, Title } from '../../components/ui'
import { isLive } from '../../lib/config'
import BedsLive from './live/BedsLive'

const WARDS: Array<[string, number, number, number]> = [['Ward 1 · General', 20, 18, 1], ['Ward 2 · Heart', 12, 3, 1], ['Children', 10, 7, 0], ["Women's ward", 8, 6, 0], ['Intensive care', 4, 4, 0]]
const REQS = [
  { id: 'ngozi', name: 'Ngozi Obi, 54', sub: 'Dr Okafor · 14:20', why: 'Chest pain with ECG changes. Heart monitor, observations every 2 hours. About 3 to 5 days.', ward: 'Ward 2 · Heart', wi: 1, deposit: 'Paid ₦60,000 · by her daughter, 14:31', paid: true, beds: ['Bed 2', 'Bed 5', 'Bed 6', 'Bed 8', 'Bed 9'] },
  { id: 'unk', name: 'Unknown man, about 30', sub: 'Emergency · 14:52', why: 'Road crash, leg wound. After theatre, needs a bed. Family not found yet.', ward: 'Ward 1 · General', wi: 0, deposit: 'Waits until family is found', paid: false, beds: ['Bed 14'] },
]
const GOING: Array<[string, string, string]> = [['Rukayat Sule', 'Ward 2, bed 3', 'Today, doctor said'], ['Emeka Nwosu', 'Ward 2, bed 1', 'Tomorrow, likely'], ['2 patients', 'Ward 1', 'Tomorrow, likely'], ['ICU bed 2', 'moving to Ward 2', 'Tonight']]

const BedsDemo = () => {
  const confirm = useConfirm()
  const [tab, setTab] = useState(0)
  const [bed, setBed] = useState<Record<string, string>>({})
  const [done, setDone] = useState<Record<string, string>>({})
  const r = REQS[tab]
  const picked = bed[r.id] ?? r.beds[0]
  const used = (i: number) => WARDS[i][2] + REQS.filter((x) => done[x.id] && x.wi === i).length

  return (
    <>
      <PageHead kicker="Every ward, and who is waiting for a bed" title="Beds" right={<Link to="/admin/beds/release" className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2 shadow-sm"><span className="flex flex-col"><span className="text-sm font-semibold">1 release today</span><span className="sub text-xs">Alhaji Bello Garba, Ward 1 · burial today</span></span><span aria-hidden="true">›</span></Link>} />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {WARDS.map(([n, total, , cleaning], i) => { const u = used(i), free = total - u - cleaning, full = free <= 0; return (
          <li key={n} className={`flex flex-col gap-1.5 rounded-2xl p-4 ${full ? 'bg-[#15172A] text-white' : free <= 1 ? 'bg-[#FFF3E8] text-[#5C2507]' : 'panel'}`}>
            <span className="text-sm font-semibold">{n}</span><span className="font-display text-2xl font-bold">{full ? 'Full' : `${free} free`}</span>
            <span className={`h-1.5 rounded-full ${full ? 'bg-white/20' : 'bg-mist'}`}><span className={`block h-full rounded-full ${full ? 'bg-kola' : 'bg-accent'}`} style={{ width: `${(u / total) * 100}%` }} /></span>
            <span className="text-xs opacity-80">{u} of {total} in use{cleaning ? ` · ${cleaning} cleaning` : ''}</span>
          </li>
        ) })}
      </ul>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Panel label="Waiting for a bed">
          <div role="tablist" aria-label="Waiting for a bed" className="flex flex-wrap gap-2">
            {REQS.map((x, i) => <button key={x.id} role="tab" type="button" aria-selected={tab === i} onClick={() => setTab(i)} className={`flex flex-col rounded-xl px-3.5 py-2 text-left ${tab === i ? 'bg-accent text-white' : 'border border-line bg-white'}`}><span className="font-semibold">{x.name}</span><span className="text-xs opacity-80">{done[x.id] ? `✓ ${done[x.id]}` : x.sub}</span></button>)}
          </div>
          <p className="text-[15px]">{r.why}</p>
          <dl className="grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl bg-desk p-3"><dt className="sub text-xs font-semibold">Asked for</dt><dd className="font-semibold">{r.ward}</dd></div>
            <div className={`rounded-xl p-3 ${r.paid ? 'bg-accent-soft' : 'bg-[#FFF3E8] text-[#5C2507]'}`}><dt className="text-xs font-semibold opacity-80">Deposit</dt><dd className="font-semibold">{r.deposit}</dd></div>
          </dl>
          <p className="text-sm font-semibold">Free beds on {r.ward}</p>
          <div role="radiogroup" aria-label="Free beds" className="flex flex-wrap gap-2">{r.beds.map((b) => <button key={b} type="button" role="radio" aria-checked={picked === b} disabled={!!done[r.id]} onClick={() => setBed({ ...bed, [r.id]: b })} className={`h-10 rounded-xl px-3.5 font-mono text-sm ${picked === b ? 'bg-accent text-white' : 'border border-line bg-white'}`}>{b}</button>)}</div>
          <button type="button" className={done[r.id] ? btn.done : btn.primary} onClick={async () => { if (done[r.id] || await confirm({ title: `Give ${picked}?`, body: 'The ward nurse gets the care plan.', yes: 'Give the bed' })) { const d = { ...done }; if (d[r.id]) delete d[r.id]; else d[r.id] = `${picked} given`; setDone(d) } }}>{done[r.id] ? `✓ ${done[r.id]}` : `Give ${picked}`}</button>
          {done[r.id] && <Note>{r.paid ? 'The ward nurse gets the care plan and a porter is called. The family sees the bed and the daily bill.' : 'The ward nurse gets the care plan. The bill opens now; the deposit is asked for when family is found.'}</Note>}
        </Panel>
        <Panel label="Likely going home" className="self-start">
          <Title right={<AiTag>AI GUESS</AiTag>}>Likely going home</Title>
          <ul className="flex flex-col divide-y divide-rule text-sm">{GOING.map(([n, w, t]) => <li key={n} className="flex justify-between gap-2 py-2.5"><span><span className="font-semibold">{n}</span> <span className="sub">· {w}</span></span><span>{t}</span></li>)}</ul>
          <p className="sub text-[13px]">From how long similar stays last. Only a doctor decides who goes home.</p>
        </Panel>
      </div>
    </>
  )
}

const BedsPage = () => (isLive ? <BedsLive /> : <BedsDemo />)

export default BedsPage
